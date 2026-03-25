/**
 * Full Year Import Script (2025-03 ~ 2026-03)
 * Downloads CSV data from Google Sheets and imports into the database
 * Separates 내용(description) and 적요/메모(memo) fields
 * 
 * 2026-03: 교회 only (no 교목실)
 */

const https = require('https');
const Database = require('better-sqlite3');
const path = require('path');

const DB_PATH = path.join(__dirname, '..', 'dev.db');
const db = new Database(DB_PATH);

// Enable WAL mode for better performance
db.pragma('journal_mode = WAL');

// ── Sheet definitions ──────────────────────────────────────────
// Each sheet represents one fiscal month
// Order: March 2025 ~ March 2026 (13 months)
const SHEETS = [
    { id: '1HN_QOKHaxaa3PVHKsMZdjOqOiSEbHzDRRrlEBwYQxHI', label: '2025-03', year: 2025, month: 3, startDate: '2025-02-14', endDate: '2025-03-14', includeChaplaincy: true },
    { id: '1PXJZXm4K7bCBOA94HiqPrZIkbVJ_3FcXKFMM4dnPDAw', label: '2025-04', year: 2025, month: 4, includeChaplaincy: true },
    { id: '1NQ726Zr_l2wAmWAokl1QnWYiNq-Q0CL3o6QoIdE7N6Y', label: '2025-05', year: 2025, month: 5, includeChaplaincy: true },
    { id: '1Vv-7ZFZuEFLCcJvHCsElQ8kIxvwhG3IadmuM-m2Qtac', label: '2025-06', year: 2025, month: 6, includeChaplaincy: true },
    { id: '1aEdrhcxs5fbsNPYEdlrB-NU3cfTWdZp1ByGjN8v6nxY', label: '2025-07', year: 2025, month: 7, includeChaplaincy: true },
    { id: '1HousVLxFoDJ0VczwzipgJ6-yZYdIYnUGC2PwH8SN-AE', label: '2025-08', year: 2025, month: 8, includeChaplaincy: true },
    { id: '1jhVNdUGa4pwlj0Tns8KPPLjpECHZWRhTN6OwLpNFNQw', label: '2025-09', year: 2025, month: 9, includeChaplaincy: true },
    { id: '1TO_cSHQyc8Zv3pQMCmaot7nlx7wCt8BHeBZzmq7Htgc', label: '2025-10', year: 2025, month: 10, includeChaplaincy: true },
    { id: '1dc92TcgfUo7CRltVPPKTm67FlcgQEhae7sal35xB2T8', label: '2025-11', year: 2025, month: 11, includeChaplaincy: true },
    { id: '1uc3Epf-55j4t0h_rtI4EXVqYDrL-iMCYXjKLAc3yTUA', label: '2025-12', year: 2025, month: 12, includeChaplaincy: true },
    { id: '1hHmF8SDqXaTRgZt8HTMum6qNp0xA3x0lmrGj70EFuVg', label: '2026-01', year: 2026, month: 1, includeChaplaincy: true },
    { id: '1ph5PX7gsw5LTmTMNIpT16xEw0c6lIFq2CjONlVxL33Y', label: '2026-02', year: 2026, month: 2, includeChaplaincy: true },
    { id: '1cey9lQtdrEfdImISaEw5JvVrhItxbGXRl3i51UrRX5E', label: '2026-03', year: 2026, month: 3, includeChaplaincy: false }, // 교회 only
];

// Tab GIDs
const GID_CHURCH = 1498528129;
const GID_CHAPLAINCY = 1732160294;

// Account IDs
const ACCOUNT_CHURCH = 1;
const ACCOUNT_CHAPLAINCY = 2;

// SubCategory mapping (sheet category name → DB subcategory ID)
const EXPENSE_CATEGORY_MAP = {
    '학교회입': 9,
    '예배 준비': 10,
    '찬양팀 사례': 11,
    '외부강사 사례': 12,
    '캠퍼스 선교': 13,
    '국내 선교': 14,
    '해외 선교': 15,
    '식사 준비': 16,
    '경조비': 17,
    '수련회': 18,
    '교내 사역': 19,  // Maps to "교회 사역" in DB
    '교회 사역': 19,
    '구제 사역': 20,
    '운영': 21,
    '목회활동': 22,
    '대외협력': 23,
    '유지보수비': 24,
    '감가상각비': 25,
    '복리후생': 26,
};

const INCOME_CATEGORY_MAP = {
    '주일 헌금': 1,
    '주일헌금': 1,
    '십일조': 2,
    '감사헌금': 3,
    '감사 헌금': 3,
    '목적헌금': 4,
    '목적 헌금': 4,
    '절기헌금': 5,
    '절기 헌금': 5,
    '건축헌금': 6,
    '건축 헌금': 6,
    '이자': 7,
    '이자세입': 7,
    '발전기금이자': 7,
    '회입': 8,
};

// Member lookup
const membersRows = db.prepare('SELECT id, name FROM Member').all();
const memberMap = {};
membersRows.forEach(m => { memberMap[m.name] = m.id; });

// ── CSV Parsing ──────────────────────────────────────────
function parseCSV(text) {
    const rows = [];
    let current = '';
    let inQuotes = false;

    for (let i = 0; i < text.length; i++) {
        const ch = text[i];
        if (ch === '"') {
            if (inQuotes && text[i + 1] === '"') {
                current += '"';
                i++;
            } else {
                inQuotes = !inQuotes;
            }
        } else if (ch === ',' && !inQuotes) {
            rows.length === 0 ? rows.push([current]) : rows[rows.length - 1].push(current);
            current = '';
        } else if ((ch === '\r' || ch === '\n') && !inQuotes) {
            if (ch === '\r' && text[i + 1] === '\n') i++;
            if (rows.length === 0) rows.push([current]);
            else rows[rows.length - 1].push(current);
            current = '';
            rows.push([]);
        } else {
            current += ch;
        }
    }
    // Push last field
    if (rows.length === 0) rows.push([current]);
    else rows[rows.length - 1].push(current);

    return rows.filter(r => r.length > 1); // filter empty rows
}

function cleanAmount(str) {
    if (!str) return 0;
    return parseInt(str.replace(/[,\s]/g, '')) || 0;
}

function parseDate(dateStr, sheetLabel) {
    if (!dateStr) return null;
    dateStr = dateStr.trim().replace(/\s+/g, '');

    // Format: "M. DD", "M.DD", "M/DD"
    const match = dateStr.match(/(\d{1,2})[\.\/]\s*(\d{1,2})/);
    if (!match) return null;

    const m = parseInt(match[1]);
    const d = parseInt(match[2]);

    // Determine year from sheet label
    const [sheetYear, sheetMonth] = sheetLabel.split('-').map(Number);

    // Figure out the actual year based on the fiscal month
    let year = sheetYear;

    // If month in data is December+ and sheet is early year, it's previous year
    if (m === 12 && sheetMonth <= 2) {
        year = sheetYear - 1;
    }
    // If month in data is January and sheet month is > 10, it's next year  
    if (m === 1 && sheetMonth >= 11) {
        year = sheetYear + 1;
    }

    const dateObj = new Date(year, m - 1, d, 12, 0, 0);
    return dateObj.toISOString();
}

// ── HTTP Download ──────────────────────────────────────────
function downloadCSV(sheetId, gid) {
    return new Promise((resolve, reject) => {
        const url = `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=csv&gid=${gid}`;

        const makeRequest = (url, redirectCount = 0) => {
            if (redirectCount > 5) return reject(new Error('Too many redirects'));

            const protocol = url.startsWith('https') ? https : require('http');
            protocol.get(url, (res) => {
                if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
                    makeRequest(res.headers.location, redirectCount + 1);
                    return;
                }
                if (res.statusCode !== 200) {
                    reject(new Error(`HTTP ${res.statusCode} for gid=${gid}`));
                    return;
                }

                const chunks = [];
                res.on('data', chunk => chunks.push(chunk));
                res.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
                res.on('error', reject);
            }).on('error', reject);
        };

        makeRequest(url);
    });
}

// ── Parse Church tab CSV ──────────────────────────────────
function parseChurchCSV(csv, sheetLabel) {
    const rows = parseCSV(csv);
    const expenses = [];
    const incomes = [];

    // Find the header row (look for "날짜")
    let headerIdx = -1;
    for (let i = 0; i < rows.length; i++) {
        const joined = rows[i].join(',');
        if (joined.includes('날짜') && joined.includes('금액')) {
            headerIdx = i;
            break;
        }
    }

    if (headerIdx < 0) {
        console.warn(`  [WARN] No header found in church tab for ${sheetLabel}`);
        return { expenses, incomes };
    }

    // Data rows start after header
    for (let i = headerIdx + 1; i < rows.length; i++) {
        const row = rows[i];
        if (!row || row.length < 6) continue;

        // Columns layout (0-indexed, col 0 is empty):
        // Expense: [0]empty, [1]date, [2]amount, [3]content, [4]category, [5]memo
        // Income:  [0]...[5]..., [6]empty, [7]date, [8]amount, [9]name, [10]category, [11]receipt, [12]memo

        // Parse expense side
        const expDate = row[1] ? row[1].trim() : '';
        const expAmount = row[2] ? cleanAmount(row[2]) : 0;
        const expContent = row[3] ? row[3].trim() : '';
        const expCategory = row[4] ? row[4].trim() : '';
        const expMemo = row[5] ? row[5].trim() : '';

        if (expDate && expAmount > 0 && expCategory) {
            const date = parseDate(expDate, sheetLabel);
            if (date) {
                let subCatId = EXPENSE_CATEGORY_MAP[expCategory];
                // Fuzzy match: try partial matching for encoding issues
                if (!subCatId) {
                    for (const [key, val] of Object.entries(EXPENSE_CATEGORY_MAP)) {
                        if (expCategory.includes(key) || key.includes(expCategory)) {
                            subCatId = val;
                            break;
                        }
                    }
                }
                if (subCatId) {
                    expenses.push({
                        date,
                        amount: expAmount,
                        description: expContent,
                        memo: expMemo,
                        subCategoryId: subCatId,
                        donorName: '',
                        needsReceipt: false,
                        memberId: null,
                    });
                } else {
                    console.warn(`  [WARN] Unknown expense category: "${expCategory}" in ${sheetLabel} (content: ${expContent})`);
                }
            }
        }

        // Parse income side (columns 7+)
        const incDate = row.length > 7 ? (row[7] || '').trim() : '';
        const incAmount = row.length > 8 ? cleanAmount(row[8]) : 0;
        const incName = row.length > 9 ? (row[9] || '').trim() : '';
        const incCategory = row.length > 10 ? (row[10] || '').trim() : '';
        const incReceipt = row.length > 11 ? (row[11] || '').trim() : '';
        const incMemo = row.length > 12 ? (row[12] || '').trim() : '';

        if (incDate && incAmount > 0) {
            const date = parseDate(incDate, sheetLabel);
            if (date) {
                let subCatId = INCOME_CATEGORY_MAP[incCategory];
                if (!subCatId) {
                    // Try matching the incName for cases like "은행이자"
                    if (incName.includes('이자') || incName === '은행이자') {
                        subCatId = 7; // 이자
                    } else if (incName.includes('발전기금')) {
                        subCatId = 7;
                    }
                }

                if (subCatId) {
                    // For interest income, the "name" is actually description, not a donor
                    let donorName = incName;
                    let description = '';

                    if (subCatId === 7) { // Interest
                        description = incName;
                        donorName = '';
                    }

                    // Check for member match
                    let memberId = null;
                    if (donorName && memberMap[donorName]) {
                        memberId = memberMap[donorName];
                    }

                    incomes.push({
                        date,
                        amount: incAmount,
                        description: description,
                        memo: incMemo,
                        subCategoryId: subCatId,
                        donorName,
                        needsReceipt: incReceipt === 'O' || incReceipt === 'o',
                        memberId,
                    });
                } else {
                    console.warn(`  [WARN] Unknown income category: "${incCategory}" for "${incName}" in ${sheetLabel}`);
                }
            }
        }
    }

    return { expenses, incomes };
}

// ── Parse Chaplaincy tab CSV ──────────────────────────────
function parseChaplaincyCSV(csv, sheetLabel) {
    const rows = parseCSV(csv);
    const expenses = [];
    const incomes = [];

    let headerIdx = -1;
    for (let i = 0; i < rows.length; i++) {
        const joined = rows[i].join(',');
        if (joined.includes('날짜') && joined.includes('금액')) {
            headerIdx = i;
            break;
        }
    }

    if (headerIdx < 0) {
        console.warn(`  [WARN] No header found in chaplaincy tab for ${sheetLabel}`);
        return { expenses, incomes };
    }

    for (let i = headerIdx + 1; i < rows.length; i++) {
        const row = rows[i];
        if (!row || row.length < 5) continue;

        // Expense side: [0]empty, [1]date, [2]amount, [3]content, [4]category, [5]memo
        const expDate = row[1] ? row[1].trim() : '';
        const expAmount = row[2] ? cleanAmount(row[2]) : 0;
        const expContent = row[3] ? row[3].trim() : '';
        const expCategory = row[4] ? row[4].trim() : '';
        const expMemo = row[5] ? row[5].trim() : '';

        if (expDate && expAmount > 0 && expCategory) {
            const date = parseDate(expDate, sheetLabel);
            if (date) {
                let subCatId = EXPENSE_CATEGORY_MAP[expCategory];
                if (!subCatId) {
                    for (const [key, val] of Object.entries(EXPENSE_CATEGORY_MAP)) {
                        if (expCategory.includes(key) || key.includes(expCategory)) {
                            subCatId = val;
                            break;
                        }
                    }
                }
                if (subCatId) {
                    expenses.push({
                        date,
                        amount: expAmount,
                        description: expContent,
                        memo: expMemo,
                        subCategoryId: subCatId,
                        donorName: '',
                        needsReceipt: false,
                        memberId: null,
                    });
                } else {
                    console.warn(`  [WARN] Unknown chaplaincy expense category: "${expCategory}" (${expContent}) in ${sheetLabel}`);
                }
            }
        }

        // Income side: [6]empty, [7]date, [8]amount, [9]name, [10]category
        const incDate = row.length > 7 ? (row[7] || '').trim() : '';
        const incAmount = row.length > 8 ? cleanAmount(row[8]) : 0;
        const incName = row.length > 9 ? (row[9] || '').trim() : '';
        const incCategory = row.length > 10 ? (row[10] || '').trim() : '';

        if (incDate && incAmount > 0) {
            const date = parseDate(incDate, sheetLabel);
            if (date) {
                let subCatId = INCOME_CATEGORY_MAP[incCategory];
                if (!subCatId) {
                    if (incName.includes('이자')) subCatId = 7;
                    else if (incCategory.includes('이자')) subCatId = 7;
                }

                if (subCatId) {
                    let donorName = incName;
                    let description = '';
                    if (subCatId === 7) {
                        description = incName;
                        donorName = '';
                    }

                    let memberId = null;
                    if (donorName && memberMap[donorName]) {
                        memberId = memberMap[donorName];
                    }

                    incomes.push({
                        date,
                        amount: incAmount,
                        description: description,
                        memo: '',
                        subCategoryId: subCatId,
                        donorName,
                        needsReceipt: false,
                        memberId,
                    });
                } else {
                    console.warn(`  [WARN] Unknown chaplaincy income category: "${incCategory}" for "${incName}" in ${sheetLabel}`);
                }
            }
        }
    }

    return { expenses, incomes };
}

// ── Database Insert ──────────────────────────────────────────
const insertStmt = db.prepare(`
  INSERT INTO [Transaction] (date, amount, description, memo, donorName, needsReceipt, accountId, subCategoryId, memberId, createdAt, updatedAt)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))
`);

function insertTransactions(transactions, accountId) {
    let count = 0;
    for (const tx of transactions) {
        try {
            insertStmt.run(
                tx.date,
                tx.amount,
                tx.description || '',
                tx.memo || '',
                tx.donorName || '',
                tx.needsReceipt ? 1 : 0,
                accountId,
                tx.subCategoryId,
                tx.memberId || null,
            );
            count++;
        } catch (err) {
            console.error(`  [ERROR] Insert failed: ${err.message}`, tx);
        }
    }
    return count;
}

// ── Main ──────────────────────────────────────────────────
async function main() {
    console.log('=== Full Year Import (2025-03 ~ 2026-03) ===');
    console.log(`Database: ${DB_PATH}`);

    // Delete all existing transactions
    const existingCount = db.prepare('SELECT COUNT(*) as cnt FROM [Transaction]').get().cnt;
    console.log(`\nDeleting ${existingCount} existing transactions...`);
    db.prepare('DELETE FROM [Transaction]').run();
    console.log('Done.\n');

    let totalInserted = 0;
    const summaryByMonth = [];

    for (const sheet of SHEETS) {
        console.log(`\n────── ${sheet.label} ──────`);

        // Download Church tab
        let churchCSV;
        try {
            console.log(`  Downloading 교회 tab...`);
            churchCSV = await downloadCSV(sheet.id, GID_CHURCH);
        } catch (err) {
            console.error(`  [ERROR] Failed to download church tab: ${err.message}`);
            continue;
        }

        const churchData = parseChurchCSV(churchCSV, sheet.label);
        console.log(`  교회 지출: ${churchData.expenses.length}건, 수입: ${churchData.incomes.length}건`);

        let monthExpTotal = 0, monthIncTotal = 0;

        const churchExpCount = insertTransactions(churchData.expenses, ACCOUNT_CHURCH);
        const churchIncCount = insertTransactions(churchData.incomes, ACCOUNT_CHURCH);

        const churchExpSum = churchData.expenses.reduce((s, t) => s + t.amount, 0);
        const churchIncSum = churchData.incomes.reduce((s, t) => s + t.amount, 0);
        monthExpTotal += churchExpSum;
        monthIncTotal += churchIncSum;

        console.log(`  교회 지출 합계: ${churchExpSum.toLocaleString()}원 (${churchExpCount}건)`);
        console.log(`  교회 수입 합계: ${churchIncSum.toLocaleString()}원 (${churchIncCount}건)`);
        totalInserted += churchExpCount + churchIncCount;

        // Download Chaplaincy tab
        if (sheet.includeChaplaincy) {
            let chapCSV;
            try {
                console.log(`  Downloading 교목실 tab...`);
                chapCSV = await downloadCSV(sheet.id, GID_CHAPLAINCY);
            } catch (err) {
                console.error(`  [ERROR] Failed to download chaplaincy tab: ${err.message}`);
                continue;
            }

            const chapData = parseChaplaincyCSV(chapCSV, sheet.label);
            console.log(`  교목실 지출: ${chapData.expenses.length}건, 수입: ${chapData.incomes.length}건`);

            const chapExpCount = insertTransactions(chapData.expenses, ACCOUNT_CHAPLAINCY);
            const chapIncCount = insertTransactions(chapData.incomes, ACCOUNT_CHAPLAINCY);

            const chapExpSum = chapData.expenses.reduce((s, t) => s + t.amount, 0);
            const chapIncSum = chapData.incomes.reduce((s, t) => s + t.amount, 0);
            monthExpTotal += chapExpSum;
            monthIncTotal += chapIncSum;

            console.log(`  교목실 지출 합계: ${chapExpSum.toLocaleString()}원 (${chapExpCount}건)`);
            console.log(`  교목실 수입 합계: ${chapIncSum.toLocaleString()}원 (${chapIncCount}건)`);
            totalInserted += chapExpCount + chapIncCount;
        }

        summaryByMonth.push({
            month: sheet.label,
            expenseTotal: monthExpTotal,
            incomeTotal: monthIncTotal,
        });
    }

    // Final summary
    console.log('\n\n═══════════════════════════════════════════');
    console.log('  IMPORT SUMMARY');
    console.log('═══════════════════════════════════════════');
    console.log(`Total transactions inserted: ${totalInserted}`);
    console.log('');
    console.log('Month       | Income          | Expense');
    console.log('------------|-----------------|------------------');
    for (const s of summaryByMonth) {
        console.log(`${s.month.padEnd(12)}| ${s.incomeTotal.toLocaleString().padStart(15)} | ${s.expenseTotal.toLocaleString().padStart(15)}`);
    }

    const finalCount = db.prepare('SELECT COUNT(*) as cnt FROM [Transaction]').get().cnt;
    console.log(`\nFinal transaction count in DB: ${finalCount}`);

    db.close();
    console.log('\nDone!');
}

main().catch(err => {
    console.error('FATAL:', err);
    process.exit(1);
});
