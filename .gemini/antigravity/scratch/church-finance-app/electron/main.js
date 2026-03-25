const { app, BrowserWindow, dialog, Menu, ipcMain } = require('electron');
const path = require('path');
const { fork } = require('child_process');
const fs = require('fs');
const http = require('http');

// Check if we are in development mode
const isDev = !app.isPackaged;

let mainWindow;
let nextProcess;
let dbPath; // Track the actual DB file path

function createWindow() {
    mainWindow = new BrowserWindow({
        width: 1200,
        height: 800,
        webPreferences: {
            nodeIntegration: false,
            contextIsolation: true,
            preload: path.join(__dirname, 'preload.js'),
        },
    });

    mainWindow.on('closed', () => {
        mainWindow = null;
    });
}

function setupDatabase() {
    if (!isDev) {
        const userDataPath = app.getPath('userData');
        const dbFileName = 'dev.db';
        dbPath = path.join(userDataPath, dbFileName);

        // Copy DB if not exists
        if (!fs.existsSync(dbPath)) {
            const sourcePath = path.join(process.resourcesPath, 'prisma', dbFileName);
            if (fs.existsSync(sourcePath)) {
                // Ensure the directory exists
                fs.mkdirSync(userDataPath, { recursive: true });
                fs.copyFileSync(sourcePath, dbPath);
                console.log('Database initialized at:', dbPath);
            } else {
                console.error('Initial database not found at:', sourcePath);
            }
        }

        console.log('Using database:', dbPath);
        const prismaUrl = 'file:///' + dbPath.replace(/\\/g, '/');
        process.env.DATABASE_URL = prismaUrl;
        console.log('Prisma DATABASE_URL:', prismaUrl);
        return dbPath;
    }
    // In dev mode, use the local dev.db
    dbPath = path.resolve(__dirname, '..', 'dev.db');
    return process.env.DATABASE_URL;
}

// ===== AUTO-MIGRATION: Ensure all tables exist =====

function ensureSchema() {
    if (!dbPath || !fs.existsSync(dbPath)) return;

    try {
        const Database = require('better-sqlite3');
        const db = new Database(dbPath);

        // Get existing tables
        const existingTables = db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all().map(r => r.name);
        console.log('Existing tables:', existingTables);

        // Create missing tables
        if (!existingTables.includes('Account')) {
            db.exec(`CREATE TABLE "Account" (
                "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
                "name" TEXT NOT NULL,
                "type" TEXT NOT NULL DEFAULT 'general',
                "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
            )`);
            db.exec(`CREATE UNIQUE INDEX "Account_name_key" ON "Account"("name")`);
            console.log('Created Account table');
        }

        if (!existingTables.includes('Category')) {
            db.exec(`CREATE TABLE "Category" (
                "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
                "name" TEXT NOT NULL,
                "type" TEXT NOT NULL,
                "sortOrder" INTEGER NOT NULL DEFAULT 0,
                "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
            )`);
            db.exec(`CREATE UNIQUE INDEX "Category_name_type_key" ON "Category"("name", "type")`);
            console.log('Created Category table');
        }

        if (!existingTables.includes('SubCategory')) {
            db.exec(`CREATE TABLE "SubCategory" (
                "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
                "name" TEXT NOT NULL,
                "categoryId" INTEGER NOT NULL,
                "sortOrder" INTEGER NOT NULL DEFAULT 0,
                "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
                CONSTRAINT "SubCategory_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category" ("id") ON DELETE CASCADE ON UPDATE CASCADE
            )`);
            db.exec(`CREATE UNIQUE INDEX "SubCategory_name_categoryId_key" ON "SubCategory"("name", "categoryId")`);
            console.log('Created SubCategory table');
        }

        if (!existingTables.includes('Member')) {
            db.exec(`CREATE TABLE "Member" (
                "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
                "name" TEXT NOT NULL,
                "residentNumber" TEXT NOT NULL DEFAULT '',
                "phone" TEXT NOT NULL DEFAULT '',
                "address" TEXT NOT NULL DEFAULT '',
                "postalCode" TEXT NOT NULL DEFAULT '',
                "memo" TEXT NOT NULL DEFAULT '',
                "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
                "updatedAt" DATETIME NOT NULL
            )`);
            console.log('Created Member table');
        }

        if (!existingTables.includes('Transaction')) {
            db.exec(`CREATE TABLE "Transaction" (
                "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
                "date" DATETIME NOT NULL,
                "amount" INTEGER NOT NULL,
                "description" TEXT NOT NULL DEFAULT '',
                "memo" TEXT NOT NULL DEFAULT '',
                "donorName" TEXT NOT NULL DEFAULT '',
                "needsReceipt" BOOLEAN NOT NULL DEFAULT false,
                "accountId" INTEGER NOT NULL,
                "subCategoryId" INTEGER NOT NULL,
                "memberId" INTEGER,
                "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
                "updatedAt" DATETIME NOT NULL,
                CONSTRAINT "Transaction_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
                CONSTRAINT "Transaction_subCategoryId_fkey" FOREIGN KEY ("subCategoryId") REFERENCES "SubCategory" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
                CONSTRAINT "Transaction_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "Member" ("id") ON DELETE SET NULL ON UPDATE CASCADE
            )`);
            console.log('Created Transaction table');
        }

        if (!existingTables.includes('Note')) {
            db.exec(`CREATE TABLE "Note" (
                "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
                "year" INTEGER NOT NULL,
                "month" INTEGER NOT NULL,
                "type" TEXT NOT NULL,
                "content" TEXT NOT NULL DEFAULT '',
                "income" INTEGER NOT NULL DEFAULT 0,
                "expense" INTEGER NOT NULL DEFAULT 0,
                "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
                "updatedAt" DATETIME NOT NULL
            )`);
            db.exec(`CREATE UNIQUE INDEX "Note_year_month_type_key" ON "Note"("year", "month", "type")`);
            console.log('Created Note table');
        }

        if (!existingTables.includes('Budget')) {
            db.exec(`CREATE TABLE "Budget" (
                "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
                "year" INTEGER NOT NULL,
                "subCategoryId" INTEGER NOT NULL,
                "accountId" INTEGER NOT NULL,
                "amount" INTEGER NOT NULL DEFAULT 0,
                "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
                "updatedAt" DATETIME NOT NULL,
                CONSTRAINT "Budget_subCategoryId_fkey" FOREIGN KEY ("subCategoryId") REFERENCES "SubCategory" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
                CONSTRAINT "Budget_accountId_fkey" FOREIGN KEY ("accountId") REFERENCES "Account" ("id") ON DELETE CASCADE ON UPDATE CASCADE
            )`);
            db.exec(`CREATE UNIQUE INDEX "Budget_year_subCategoryId_accountId_key" ON "Budget"("year", "subCategoryId", "accountId")`);
            console.log('Created Budget table');
        }

        if (!existingTables.includes('ChurchInfo')) {
            db.exec(`CREATE TABLE "ChurchInfo" (
                "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
                "name" TEXT NOT NULL DEFAULT '',
                "representative" TEXT NOT NULL DEFAULT '',
                "address" TEXT NOT NULL DEFAULT '',
                "phone" TEXT NOT NULL DEFAULT '',
                "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
                "updatedAt" DATETIME NOT NULL
            )`);
            console.log('Created ChurchInfo table');
        }

        if (!existingTables.includes('PurposeFund')) {
            db.exec(`CREATE TABLE "PurposeFund" (
                "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
                "name" TEXT NOT NULL,
                "memo" TEXT NOT NULL DEFAULT '',
                "isReserve" BOOLEAN NOT NULL DEFAULT false,
                "sortOrder" INTEGER NOT NULL DEFAULT 0,
                "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
                "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
            )`);
            db.exec(`CREATE UNIQUE INDEX "PurposeFund_name_key" ON "PurposeFund"("name")`);
            console.log('Created PurposeFund table');
        }

        if (!existingTables.includes('PurposeTransaction')) {
            db.exec(`CREATE TABLE "PurposeTransaction" (
                "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
                "date" DATETIME NOT NULL,
                "type" TEXT NOT NULL,
                "purposeFundId" INTEGER NOT NULL,
                "donor" TEXT NOT NULL DEFAULT '',
                "detail" TEXT NOT NULL DEFAULT '',
                "amount" INTEGER NOT NULL,
                "confirmMemo" TEXT NOT NULL DEFAULT '',
                "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
                "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
                CONSTRAINT "PurposeTransaction_purposeFundId_fkey" FOREIGN KEY ("purposeFundId") REFERENCES "PurposeFund" ("id") ON DELETE CASCADE ON UPDATE CASCADE
            )`);
            console.log('Created PurposeTransaction table');
        }

        db.close();
        console.log('Schema check complete.');
    } catch (err) {
        console.error('Schema migration error:', err);
    }

    // Run column migrations for existing tables
    try {
        const Database = require('better-sqlite3');
        const db = new Database(dbPath);

        // Add familyGroupId to Member if not exists
        const memberCols = db.prepare("PRAGMA table_info('Member')").all().map(c => c.name);
        if (!memberCols.includes('familyGroupId')) {
            db.exec('ALTER TABLE "Member" ADD COLUMN "familyGroupId" INTEGER');
            console.log('Added familyGroupId column to Member');
        }

        // Add new Member columns (v1.7 - extended member fields)
        const newMemberCols = [
            { name: 'memberType', sql: `ALTER TABLE "Member" ADD COLUMN "memberType" TEXT NOT NULL DEFAULT 'korean'` },
            { name: 'birthDate', sql: `ALTER TABLE "Member" ADD COLUMN "birthDate" TEXT NOT NULL DEFAULT ''` },
            { name: 'department', sql: `ALTER TABLE "Member" ADD COLUMN "department" TEXT NOT NULL DEFAULT ''` },
            { name: 'grade', sql: `ALTER TABLE "Member" ADD COLUMN "grade" TEXT NOT NULL DEFAULT ''` },
            { name: 'maritalStatus', sql: `ALTER TABLE "Member" ADD COLUMN "maritalStatus" TEXT NOT NULL DEFAULT ''` },
            { name: 'faithLevel', sql: `ALTER TABLE "Member" ADD COLUMN "faithLevel" TEXT NOT NULL DEFAULT ''` },
            { name: 'faithYears', sql: `ALTER TABLE "Member" ADD COLUMN "faithYears" TEXT NOT NULL DEFAULT ''` },
            { name: 'email', sql: `ALTER TABLE "Member" ADD COLUMN "email" TEXT NOT NULL DEFAULT ''` },
            { name: 'emergencyContact', sql: `ALTER TABLE "Member" ADD COLUMN "emergencyContact" TEXT NOT NULL DEFAULT ''` },
            { name: 'homeAddress', sql: `ALTER TABLE "Member" ADD COLUMN "homeAddress" TEXT NOT NULL DEFAULT ''` },
            { name: 'previousChurch', sql: `ALTER TABLE "Member" ADD COLUMN "previousChurch" TEXT NOT NULL DEFAULT ''` },
            { name: 'position', sql: `ALTER TABLE "Member" ADD COLUMN "position" TEXT NOT NULL DEFAULT ''` },
            { name: 'leader', sql: `ALTER TABLE "Member" ADD COLUMN "leader" TEXT NOT NULL DEFAULT ''` },
            { name: 'cell', sql: `ALTER TABLE "Member" ADD COLUMN "cell" TEXT NOT NULL DEFAULT ''` },
            { name: 'servicePreference', sql: `ALTER TABLE "Member" ADD COLUMN "servicePreference" TEXT NOT NULL DEFAULT ''` },
        ];
        for (const col of newMemberCols) {
            if (!memberCols.includes(col.name)) {
                db.exec(col.sql);
                console.log(`Added ${col.name} column to Member`);
            }
        }

        // Add memo to Transaction if not exists
        const txCols = db.prepare("PRAGMA table_info('Transaction')").all().map(c => c.name);
        if (!txCols.includes('memo')) {
            db.exec(`ALTER TABLE "Transaction" ADD COLUMN "memo" TEXT NOT NULL DEFAULT ''`);
            console.log('Added memo column to Transaction');
        }

        db.close();
    } catch (err) {
        console.error('Column migration error:', err);
    }
}

// ===== BACKUP / RESTORE FUNCTIONS =====

function getBackupDir() {
    const dir = path.join(app.getPath('userData'), 'backups');
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
    }
    return dir;
}

function autoBackup() {
    if (!dbPath || !fs.existsSync(dbPath)) return;
    try {
        const backupDir = getBackupDir();
        const now = new Date();
        const dateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
        const timeStr = `${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}`;
        const backupName = `auto-backup-${dateStr}_${timeStr}.db`;
        const backupPath = path.join(backupDir, backupName);

        fs.copyFileSync(dbPath, backupPath);
        console.log('Auto-backup saved:', backupPath);

        // Keep only the latest 10 backups
        cleanOldBackups(backupDir, 10);
    } catch (err) {
        console.error('Auto-backup failed:', err);
    }
}

function cleanOldBackups(dir, keep) {
    try {
        const files = fs.readdirSync(dir)
            .filter(f => f.startsWith('auto-backup-') && f.endsWith('.db'))
            .map(f => ({ name: f, time: fs.statSync(path.join(dir, f)).mtime.getTime() }))
            .sort((a, b) => b.time - a.time);

        for (let i = keep; i < files.length; i++) {
            fs.unlinkSync(path.join(dir, files[i].name));
            console.log('Deleted old backup:', files[i].name);
        }
    } catch (err) {
        console.error('Error cleaning old backups:', err);
    }
}

// ===== IPC HANDLERS =====

function setupIpcHandlers() {
    // Backup: copy DB to user-selected location
    ipcMain.handle('backup-save', async () => {
        if (!dbPath || !fs.existsSync(dbPath)) {
            return { success: false, error: '데이터베이스 파일을 찾을 수 없습니다.' };
        }
        const now = new Date();
        const dateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
        const result = await dialog.showSaveDialog(mainWindow, {
            title: '데이터 백업',
            defaultPath: `교회재정-백업-${dateStr}.db`,
            filters: [
                { name: '데이터베이스 파일', extensions: ['db'] },
                { name: '모든 파일', extensions: ['*'] },
            ],
        });

        if (result.canceled || !result.filePath) {
            return { success: false, canceled: true };
        }

        try {
            fs.copyFileSync(dbPath, result.filePath);
            return { success: true, path: result.filePath };
        } catch (err) {
            return { success: false, error: err.message };
        }
    });

    // Restore: copy user-selected file to DB location, then restart
    ipcMain.handle('backup-load', async () => {
        if (!dbPath) {
            return { success: false, error: '데이터베이스 경로를 확인할 수 없습니다.' };
        }

        const result = await dialog.showOpenDialog(mainWindow, {
            title: '백업 파일에서 데이터 복원',
            filters: [
                { name: '데이터베이스 파일', extensions: ['db'] },
                { name: '모든 파일', extensions: ['*'] },
            ],
            properties: ['openFile'],
        });

        if (result.canceled || result.filePaths.length === 0) {
            return { success: false, canceled: true };
        }

        const selectedFile = result.filePaths[0];

        // Confirm with user
        const confirm = await dialog.showMessageBox(mainWindow, {
            type: 'warning',
            title: '데이터 복원 확인',
            message: '현재 데이터를 선택한 백업 파일로 교체합니다.\n\n기존 데이터는 자동 백업된 후 교체됩니다.\n계속하시겠습니까?',
            buttons: ['복원', '취소'],
            defaultId: 1,
            cancelId: 1,
        });

        if (confirm.response === 1) {
            return { success: false, canceled: true };
        }

        try {
            // Auto-backup before replacing
            autoBackup();

            // Kill the Next.js server first to release DB
            if (nextProcess) {
                nextProcess.kill();
                nextProcess = null;
                // Wait a moment for the process to die
                await new Promise(resolve => setTimeout(resolve, 1000));
            }

            // Replace the DB file
            fs.copyFileSync(selectedFile, dbPath);

            // Restart the app
            app.relaunch();
            app.exit(0);

            return { success: true };
        } catch (err) {
            return { success: false, error: err.message };
        }
    });

    // Get auto-backup list
    ipcMain.handle('backup-list', async () => {
        const backupDir = getBackupDir();
        try {
            const files = fs.readdirSync(backupDir)
                .filter(f => f.endsWith('.db'))
                .map(f => {
                    const stat = fs.statSync(path.join(backupDir, f));
                    return {
                        name: f,
                        size: stat.size,
                        date: stat.mtime.toISOString(),
                    };
                })
                .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
            return { success: true, backups: files };
        } catch (err) {
            return { success: false, error: err.message, backups: [] };
        }
    });

    // Restore from auto-backup
    ipcMain.handle('backup-restore-auto', async (_event, fileName) => {
        const backupDir = getBackupDir();
        const backupFile = path.join(backupDir, fileName);

        if (!fs.existsSync(backupFile)) {
            return { success: false, error: '백업 파일을 찾을 수 없습니다.' };
        }

        const confirm = await dialog.showMessageBox(mainWindow, {
            type: 'warning',
            title: '자동 백업에서 복원',
            message: `"${fileName}" 파일로 데이터를 복원합니다.\n\n현재 데이터는 자동 백업된 후 교체됩니다.\n계속하시겠습니까?`,
            buttons: ['복원', '취소'],
            defaultId: 1,
            cancelId: 1,
        });

        if (confirm.response === 1) {
            return { success: false, canceled: true };
        }

        try {
            autoBackup();

            if (nextProcess) {
                nextProcess.kill();
                nextProcess = null;
                await new Promise(resolve => setTimeout(resolve, 1000));
            }

            fs.copyFileSync(backupFile, dbPath);
            app.relaunch();
            app.exit(0);
            return { success: true };
        } catch (err) {
            return { success: false, error: err.message };
        }
    });
}

// ===== APP MENU =====

function createMenu() {
    const template = [
        {
            label: '파일',
            submenu: [
                {
                    label: '💾 데이터 백업...',
                    accelerator: 'CmdOrCtrl+S',
                    click: async () => {
                        if (mainWindow) {
                            mainWindow.webContents.send('menu-backup-save');
                        }
                    },
                },
                {
                    label: '📂 백업에서 복원...',
                    accelerator: 'CmdOrCtrl+O',
                    click: async () => {
                        if (mainWindow) {
                            mainWindow.webContents.send('menu-backup-load');
                        }
                    },
                },
                { type: 'separator' },
                {
                    label: '종료',
                    accelerator: 'Alt+F4',
                    click: () => app.quit(),
                },
            ],
        },
        {
            label: '편집',
            submenu: [
                { role: 'undo', label: '실행 취소' },
                { role: 'redo', label: '다시 실행' },
                { type: 'separator' },
                { role: 'cut', label: '잘라내기' },
                { role: 'copy', label: '복사' },
                { role: 'paste', label: '붙여넣기' },
                { role: 'selectAll', label: '전체 선택' },
            ],
        },
        {
            label: '보기',
            submenu: [
                { role: 'reload', label: '새로고침' },
                { role: 'forceReload', label: '강제 새로고침' },
                { type: 'separator' },
                { role: 'resetZoom', label: '확대/축소 초기화' },
                { role: 'zoomIn', label: '확대' },
                { role: 'zoomOut', label: '축소' },
                { type: 'separator' },
                { role: 'togglefullscreen', label: '전체 화면' },
            ],
        },
    ];

    // Add devtools in dev mode
    if (isDev) {
        template[2].submenu.push({ type: 'separator' });
        template[2].submenu.push({ role: 'toggleDevTools', label: '개발자 도구' });
    }

    const menu = Menu.buildFromTemplate(template);
    Menu.setApplicationMenu(menu);
}

// Wait for the server to be ready by polling
function waitForServer(port, maxRetries = 30) {
    return new Promise((resolve, reject) => {
        let retries = 0;
        const check = () => {
            const req = http.get(`http://localhost:${port}`, (res) => {
                resolve();
            });
            req.on('error', () => {
                retries++;
                if (retries >= maxRetries) {
                    reject(new Error(`Server did not start after ${maxRetries} retries`));
                } else {
                    setTimeout(check, 1000);
                }
            });
            req.end();
        };
        check();
    });
}

async function startApp() {
    setupDatabase();
    ensureSchema();
    setupIpcHandlers();
    const port = 3000;

    await app.whenReady();
    createWindow();
    createMenu();

    // Auto-backup on startup
    autoBackup();

    // Show loading message
    mainWindow.loadURL(`data:text/html;charset=utf-8,
        <html>
        <body style="display:flex;align-items:center;justify-content:center;height:100vh;margin:0;background:#1a1a2e;color:#e0e0e0;font-family:sans-serif;">
            <div style="text-align:center">
                <h2>교회 재정 관리</h2>
                <p>프로그램을 시작하는 중입니다...</p>
            </div>
        </body>
        </html>`);

    if (isDev) {
        mainWindow.loadURL(`http://localhost:${port}`);
        mainWindow.webContents.openDevTools();
    } else {
        const serverPath = path.join(process.resourcesPath, 'server-build', 'server.js');
        if (!fs.existsSync(serverPath)) {
            dialog.showErrorBox('오류', `서버 파일을 찾을 수 없습니다:\n${serverPath}`);
            app.quit();
            return;
        }

        console.log('Starting Next.js server from:', serverPath);
        nextProcess = fork(serverPath, [], {
            cwd: path.join(process.resourcesPath, 'server-build'),
            env: {
                ...process.env,
                PORT: String(port),
                HOSTNAME: 'localhost',
                DATABASE_URL: process.env.DATABASE_URL,
                NODE_ENV: 'production',
            },
            stdio: ['pipe', 'pipe', 'pipe', 'ipc'],
        });

        const logFile = path.join(app.getPath('userData'), 'next-debug.log');
        nextProcess.stdout.on('data', (data) => {
            fs.appendFileSync(logFile, '[Next.js] ' + data.toString() + '\n');
        });

        nextProcess.stderr.on('data', (data) => {
            fs.appendFileSync(logFile, '[Next.js Error] ' + data.toString() + '\n');
        });

        nextProcess.on('error', (err) => {
            console.error('Failed to start Next.js server:', err);
            dialog.showErrorBox('서버 오류', `서버를 시작할 수 없습니다:\n${err.message}`);
        });

        nextProcess.on('exit', (code) => {
            console.log('Next.js server exited with code:', code);
            if (code !== 0 && code !== null) {
                dialog.showErrorBox('서버 오류', `서버가 비정상 종료되었습니다 (코드: ${code})`);
            }
        });

        try {
            await waitForServer(port);
            console.log('Server is ready, loading app...');
            mainWindow.loadURL(`http://localhost:${port}`);
        } catch (err) {
            console.error('Server startup timeout:', err);
            dialog.showErrorBox('서버 시작 실패', '서버가 시작되지 않았습니다. 프로그램을 다시 시작해주세요.');
            app.quit();
        }
    }

    app.on('activate', () => {
        if (BrowserWindow.getAllWindows().length === 0) {
            createWindow();
        }
    });

    app.on('before-quit', () => {
        // Auto-backup on exit
        autoBackup();
    });

    app.on('window-all-closed', () => {
        if (nextProcess) {
            nextProcess.kill();
        }
        if (process.platform !== 'darwin') {
            app.quit();
        }
    });
}

startApp();
