/**
 * Import missing March 2026 church data (3/4~3/8)
 * - Church expenses: 5 entries
 * - Church income: 22 entries (3/8)
 * - NO chaplaincy data
 */

const https = require('https');
const Database = require('better-sqlite3');
const path = require('path');

const DB_PATH = path.join(__dirname, '..', 'dev.db');
const db = new Database(DB_PATH);
db.pragma('journal_mode = WAL');

// Account IDs
const ACCOUNT_CHURCH = 1;

// SubCategory mapping
const EXPENSE_CATEGORY_MAP = {
    '학교회입': 9, '예배 준비': 10, '찬양팀 사례': 11, '외부강사 사례': 12,
    '캠퍼스 선교': 13, '국내 선교': 14, '해외 선교': 15, '식사 준비': 16,
    '경조비': 17, '수련회': 18, '교내 사역': 19, '교회 사역': 19,
    '구제 사역': 20, '운영': 21, '목회활동': 22, '대외협력': 23,
    '유지보수비': 24, '감가상각비': 25, '복리후생': 26,
};

const INCOME_CATEGORY_MAP = {
    '주일 헌금': 1, '주일헌금': 1, '십일조': 2,
    '감사헌금': 3, '감사 헌금': 3, '목적헌금': 4, '목적 헌금': 4,
    '절기헌금': 5, '절기 헌금': 5, '건축헌금': 6, '건축 헌금': 6,
    '이자': 7, '이자세입': 7, '발전기금이자': 7, '회입': 8,
};

// Member lookup
const membersRows = db.prepare('SELECT id, name FROM Member').all();
const memberMap = {};
membersRows.forEach(m => { memberMap[m.name] = m.id; });

const insertStmt = db.prepare(`
  INSERT INTO [Transaction] (date, amount, description, memo, donorName, needsReceipt, accountId, subCategoryId, memberId, createdAt, updatedAt)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))
`);

function makeDate(month, day) {
    return new Date(2026, month - 1, day, 12, 0, 0).toISOString();
}

function findMember(name) {
    return memberMap[name] || null;
}

// ── Missing Church Expenses (3/4~3/8) ──
const missingExpenses = [
    { date: makeDate(3, 4), amount: 250000, description: '강사비(김기석목사)', memo: '', subCategoryId: EXPENSE_CATEGORY_MAP['외부강사 사례'] },
    { date: makeDate(3, 5), amount: 37800, description: '회계감사식사', memo: '', subCategoryId: EXPENSE_CATEGORY_MAP['운영'] },
    { date: makeDate(3, 5), amount: 25000, description: '강사 식사비', memo: '김기석목사', subCategoryId: EXPENSE_CATEGORY_MAP['대외협력'] },
    { date: makeDate(3, 7), amount: 4000, description: '기독신문 구독료', memo: '', subCategoryId: EXPENSE_CATEGORY_MAP['운영'] },
    { date: makeDate(3, 8), amount: 500000, description: '강사비(김명선목사)', memo: '', subCategoryId: EXPENSE_CATEGORY_MAP['외부강사 사례'] },
];

// ── Missing Church Income (3/8) ──
const missingIncomes = [
    { date: makeDate(3, 8), amount: 3000, donorName: '이하닮', subCategoryId: INCOME_CATEGORY_MAP['주일 헌금'], needsReceipt: false },
    { date: makeDate(3, 8), amount: 83000, donorName: '무명', subCategoryId: INCOME_CATEGORY_MAP['주일 헌금'], needsReceipt: false },
    { date: makeDate(3, 8), amount: 150000, donorName: '권윤서', subCategoryId: INCOME_CATEGORY_MAP['십일조'], needsReceipt: false },
    { date: makeDate(3, 8), amount: 10000, donorName: '박재범', subCategoryId: INCOME_CATEGORY_MAP['주일 헌금'], needsReceipt: true },
    { date: makeDate(3, 8), amount: 30000, donorName: '양우성', subCategoryId: INCOME_CATEGORY_MAP['주일 헌금'], needsReceipt: false },
    { date: makeDate(3, 8), amount: 20000, donorName: '홍성순', subCategoryId: INCOME_CATEGORY_MAP['주일 헌금'], needsReceipt: false },
    { date: makeDate(3, 8), amount: 50000, donorName: '이선영', subCategoryId: INCOME_CATEGORY_MAP['목적헌금'], needsReceipt: true },
    { date: makeDate(3, 8), amount: 20000, donorName: '임금순, 김진명', subCategoryId: INCOME_CATEGORY_MAP['주일 헌금'], needsReceipt: false },
    { date: makeDate(3, 8), amount: 10000, donorName: '정은혜', subCategoryId: INCOME_CATEGORY_MAP['감사헌금'], needsReceipt: false },
    { date: makeDate(3, 8), amount: 5000, donorName: '송민', subCategoryId: INCOME_CATEGORY_MAP['주일 헌금'], needsReceipt: false },
    { date: makeDate(3, 8), amount: 30000, donorName: '권태원', subCategoryId: INCOME_CATEGORY_MAP['주일 헌금'], needsReceipt: true },
    { date: makeDate(3, 8), amount: 300000, donorName: '김미정', subCategoryId: INCOME_CATEGORY_MAP['십일조'], needsReceipt: true },
    { date: makeDate(3, 8), amount: 50000, donorName: '외국인선교부', subCategoryId: INCOME_CATEGORY_MAP['목적헌금'], needsReceipt: false },
    { date: makeDate(3, 8), amount: 5000, donorName: '장지현', subCategoryId: INCOME_CATEGORY_MAP['주일 헌금'], needsReceipt: false },
    { date: makeDate(3, 8), amount: 5000, donorName: '정기윤', subCategoryId: INCOME_CATEGORY_MAP['주일 헌금'], needsReceipt: false },
    { date: makeDate(3, 8), amount: 5000, donorName: '김하원', subCategoryId: INCOME_CATEGORY_MAP['주일 헌금'], needsReceipt: false },
    { date: makeDate(3, 8), amount: 2000, donorName: '정은혜', subCategoryId: INCOME_CATEGORY_MAP['주일 헌금'], needsReceipt: false },
    { date: makeDate(3, 8), amount: 2000, donorName: '전수현', subCategoryId: INCOME_CATEGORY_MAP['주일 헌금'], needsReceipt: false },
    { date: makeDate(3, 8), amount: 3000, donorName: '권지예', subCategoryId: INCOME_CATEGORY_MAP['주일 헌금'], needsReceipt: false },
    { date: makeDate(3, 8), amount: 3000, donorName: '김민슬', subCategoryId: INCOME_CATEGORY_MAP['주일 헌금'], needsReceipt: false },
    { date: makeDate(3, 8), amount: 10000, donorName: '권혁래', subCategoryId: INCOME_CATEGORY_MAP['주일 헌금'], needsReceipt: false },
    { date: makeDate(3, 8), amount: 10000, donorName: '주정현', subCategoryId: INCOME_CATEGORY_MAP['주일 헌금'], needsReceipt: false },
];

// ── Execute ──
console.log('=== Importing missing March 2026 church data ===');
console.log(`Database: ${DB_PATH}`);

// Check current state
const before = db.prepare("SELECT COUNT(*) as cnt FROM [Transaction] WHERE date >= '2026-03-01' AND date <= '2026-03-14'").get();
console.log(`\nCurrent March transactions in DB: ${before.cnt}`);

// Insert expenses
let expCount = 0;
for (const tx of missingExpenses) {
    insertStmt.run(tx.date, tx.amount, tx.description, tx.memo || '', '', 0, ACCOUNT_CHURCH, tx.subCategoryId, null);
    expCount++;
    console.log(`  + Expense: ${tx.date.substring(0,10)} | ${tx.amount} | ${tx.description}`);
}

// Insert incomes
let incCount = 0;
for (const tx of missingIncomes) {
    const memberId = findMember(tx.donorName);
    insertStmt.run(tx.date, tx.amount, '', '', tx.donorName, tx.needsReceipt ? 1 : 0, ACCOUNT_CHURCH, tx.subCategoryId, memberId);
    incCount++;
    console.log(`  + Income:  ${tx.date.substring(0,10)} | ${tx.amount} | ${tx.donorName} | receipt: ${tx.needsReceipt ? 'O' : '-'} | memberId: ${memberId || 'null'}`);
}

console.log(`\n--- Results ---`);
console.log(`Expenses added: ${expCount} (total: ${missingExpenses.reduce((s,t)=>s+t.amount,0).toLocaleString()}원)`);
console.log(`Income added: ${incCount} (total: ${missingIncomes.reduce((s,t)=>s+t.amount,0).toLocaleString()}원)`);

// Verify
const after = db.prepare("SELECT COUNT(*) as cnt FROM [Transaction] WHERE date >= '2026-03-01' AND date <= '2026-03-14'").get();
console.log(`\nMarch transactions after import: ${after.cnt} (was ${before.cnt})`);

// Check totals match Google Sheet
const churchIncome = db.prepare(`
    SELECT SUM(t.amount) as total, COUNT(*) as cnt 
    FROM [Transaction] t 
    JOIN [SubCategory] sc ON t.subCategoryId = sc.id 
    JOIN [Category] c ON sc.categoryId = c.id 
    WHERE t.date >= '2026-02-15' AND t.date <= '2026-03-14' 
    AND t.accountId = 1 AND c.type = 'income'
`).get();

const churchExpense = db.prepare(`
    SELECT SUM(t.amount) as total, COUNT(*) as cnt 
    FROM [Transaction] t 
    JOIN [SubCategory] sc ON t.subCategoryId = sc.id 
    JOIN [Category] c ON sc.categoryId = c.id 
    WHERE t.date >= '2026-02-15' AND t.date <= '2026-03-14' 
    AND t.accountId = 1 AND c.type = 'expense'
`).get();

console.log(`\n=== Verification (2/15~3/14) ===`);
console.log(`Church income:  ${churchIncome.cnt} rows, ${churchIncome.total.toLocaleString()}원 (Sheet: 97 rows, 6,906,824원)`);
console.log(`Church expense: ${churchExpense.cnt} rows, ${churchExpense.total.toLocaleString()}원 (Sheet: 54 rows, 7,619,440원)`);

if (churchIncome.total === 6906824) {
    console.log('✅ Church income MATCHES Google Sheet!');
} else {
    console.log(`❌ Church income MISMATCH: diff = ${churchIncome.total - 6906824}`);
}
if (churchExpense.total === 7619440) {
    console.log('✅ Church expense MATCHES Google Sheet!');
} else {
    console.log(`❌ Church expense MISMATCH: diff = ${churchExpense.total - 7619440}`);
}

db.close();
console.log('\nDone!');
