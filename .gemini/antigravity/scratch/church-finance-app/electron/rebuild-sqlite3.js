const { execSync } = require('child_process');
const path = require('path');
const fs = require('fs');

const sqlitePath = path.join(__dirname, '../.next/standalone/node_modules/better-sqlite3');

if (fs.existsSync(sqlitePath)) {
    console.log('Downloading prebuilt better-sqlite3 for Electron...');

    // Get electron version from root node_modules
    const electronVersion = require('electron/package.json').version;

    try {
        // Use prebuild-install to download the correct binary
        execSync(`npx prebuild-install --runtime electron --target ${electronVersion} --arch ${process.arch} --force`, {
            cwd: sqlitePath,
            stdio: 'inherit',
            env: { ...process.env }
        });
        console.log('Successfully downloaded prebuilt better-sqlite3 for Electron.');
    } catch (err) {
        console.error('Failed to download prebuilt better-sqlite3 for Electron:', err);
        process.exit(1);
    }
} else {
    console.log('better-sqlite3 not found in standalone/node_modules, skipping.');
}
