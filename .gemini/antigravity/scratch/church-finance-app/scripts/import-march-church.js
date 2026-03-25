/**
 * Import March 2026 church (교회) income and expense data
 * Income: rows up to 79, Expense: rows up to 53 from Google Sheets
 * Account: 교회 (id=1)
 */

const Database = require('better-sqlite3');
const db = new Database('dev.db');

const ACCOUNT_ID = 1; // 교회

// SubCategory mapping (from DB)
const SUB_CAT = {
    // Income
    '주일 헌금': 1,
    '십일조': 2,
    '감사헌금': 3,
    '목적헌금': 4,
    '절기헌금': 5,
    '건축헌금': 6,
    '이자': 7,
    '회입': 8,
    // Expense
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
    '교회 사역': 19,
    '구제 사역': 20,
    '운영': 21,
    '목회활동': 22,
    '대외협력': 23,
    '유지보수비': 24,
    '감가상각비': 25,
    '복리후생': 26,
};

// ===== INCOME DATA (수입) - 3월 entries from rows up to 79 =====
// From CSV: rows with date 3/1 for income side
const incomeData = [
    // Date, Amount, DonorName, SubCategory, NeedsReceipt, Description
    ['2026-03-01', 230000, '장지현', '십일조', true, ''],
    ['2026-03-01', 65000, '무명', '주일 헌금', false, ''],
    ['2026-03-01', 10000, '송민', '주일 헌금', false, ''],
    ['2026-03-01', 3000, '이하닮', '주일 헌금', false, ''],
    ['2026-03-01', 50000, '최헌주,박혜정', '감사헌금', false, ''],
    ['2026-03-01', 30000, '권태원', '주일 헌금', true, ''],
    ['2026-03-01', 10000, '박재범', '주일 헌금', true, ''],
    ['2026-03-01', 100000, '임금순,김진명', '목적헌금', false, ''],
    ['2026-03-01', 100000, '이영진,김미정', '감사헌금', true, ''],
    ['2026-03-01', 50000, '지대웅', '주일 헌금', false, ''],
    ['2026-03-01', 20000, '임금순,김진명', '주일 헌금', true, ''],
    ['2026-03-01', 30000, '최재중', '주일 헌금', false, ''],
    ['2026-03-01', 100000, '김경희', '주일 헌금', false, ''],
    ['2026-03-01', 30000, '정명광', '주일 헌금', false, ''],
    ['2026-03-01', 3000, '김민솔', '주일 헌금', false, ''],
    ['2026-03-01', 2000, '정은혜', '주일 헌금', false, ''],
    ['2026-03-01', 2000, '전수현', '주일 헌금', false, ''],
    ['2026-03-01', 5000, '권지예', '주일 헌금', false, ''],
    ['2026-03-01', 10000, '주정현', '주일 헌금', false, ''],
    ['2026-03-01', 25000, '무명', '십일조', false, ''],
    ['2026-03-01', 5000, '권혁래', '주일 헌금', false, ''],
    ['2026-03-01', 5000, '정기윤', '주일 헌금', false, ''],
    ['2026-03-01', 300, '캐시백', '이자', false, ''],
    ['2026-03-01', 200000, '양우성', '감사헌금', false, ''],
    ['2026-03-01', 300000, '양진숙', '십일조', true, ''],
    ['2026-03-01', 200000, '양진숙', '감사헌금', false, ''],
];

// ===== EXPENSE DATA (지출) - 3월 entries from rows up to 53 =====
// From CSV: rows with date 3.1 or 3/1 for expense side
const expenseData = [
    // Date, Amount, Description, SubCategory, Memo
    ['2026-03-01', 16000, '주일식사 김', '식사 준비', ''],
    ['2026-03-01', 87500, '애플김밥(한대앞역점)', '식사 준비', ''],
    ['2026-03-01', 135770, '주일식재료구입', '식사 준비', '이체확인증 없음'],
];

const now = new Date().toISOString();

// Prepare insert statement
const insertTx = db.prepare(`
  INSERT INTO "Transaction" (date, amount, description, donorName, needsReceipt, accountId, subCategoryId, memberId, createdAt, updatedAt)
  VALUES (?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)
`);

// Check for existing March data first
const existingCount = db.prepare("SELECT COUNT(*) as cnt FROM \"Transaction\" WHERE date >= '2026-03-01' AND date < '2026-04-01' AND accountId = 1").get();
console.log(`Existing March church transactions: ${existingCount.cnt}`);

if (existingCount.cnt > 0) {
    console.log('WARNING: March data already exists! Deleting existing March church data first...');
    db.prepare("DELETE FROM \"Transaction\" WHERE date >= '2026-03-01' AND date < '2026-04-01' AND accountId = 1").run();
    console.log('Deleted existing March church data.');
}

// Insert income data
console.log('\n=== Inserting Income Data ===');
let incomeTotal = 0;
const insertMany = db.transaction(() => {
    for (const [date, amount, donor, subCat, receipt, desc] of incomeData) {
        const subCatId = SUB_CAT[subCat];
        if (!subCatId) {
            console.log(`  WARNING: Unknown subcategory "${subCat}" for ${donor} - SKIPPING`);
            continue;
        }
        insertTx.run(date, amount, desc, donor, receipt ? 1 : 0, ACCOUNT_ID, subCatId, now, now);
        incomeTotal += amount;
        console.log(`  + ${date} | ${amount.toLocaleString()}원 | ${donor} | ${subCat}${receipt ? ' [영수증]' : ''}`);
    }
});
insertMany();
console.log(`Income total: ${incomeTotal.toLocaleString()}원 (${incomeData.length} entries)`);

// Insert expense data
console.log('\n=== Inserting Expense Data ===');
let expenseTotal = 0;
const insertExpenses = db.transaction(() => {
    for (const [date, amount, desc, subCat, memo] of expenseData) {
        const subCatId = SUB_CAT[subCat];
        if (!subCatId) {
            console.log(`  WARNING: Unknown subcategory "${subCat}" for ${desc} - SKIPPING`);
            continue;
        }
        const fullDesc = memo ? `${desc} (${memo})` : desc;
        insertTx.run(date, amount, fullDesc, '', 0, ACCOUNT_ID, subCatId, now, now);
        expenseTotal += amount;
        console.log(`  - ${date} | ${amount.toLocaleString()}원 | ${fullDesc} | ${subCat}`);
    }
});
insertExpenses();
console.log(`Expense total: ${expenseTotal.toLocaleString()}원 (${expenseData.length} entries)`);

// Verify
console.log('\n=== Verification ===');
const finalCount = db.prepare("SELECT COUNT(*) as cnt FROM \"Transaction\" WHERE date >= '2026-03-01' AND date < '2026-04-01' AND accountId = 1").get();
console.log(`Total March church transactions: ${finalCount.cnt}`);

const incomeSumResult = db.prepare(`
  SELECT COALESCE(SUM(t.amount), 0) as total 
  FROM "Transaction" t 
  JOIN SubCategory s ON t.subCategoryId = s.id 
  JOIN Category c ON s.categoryId = c.id 
  WHERE t.date >= '2026-03-01' AND t.date < '2026-04-01' AND t.accountId = 1 AND c.type = 'income'
`).get();
console.log(`Income sum: ${incomeSumResult.total.toLocaleString()}원`);

const expenseSumResult = db.prepare(`
  SELECT COALESCE(SUM(t.amount), 0) as total 
  FROM "Transaction" t 
  JOIN SubCategory s ON t.subCategoryId = s.id 
  JOIN Category c ON s.categoryId = c.id 
  WHERE t.date >= '2026-03-01' AND t.date < '2026-04-01' AND t.accountId = 1 AND c.type = 'expense'
`).get();
console.log(`Expense sum: ${expenseSumResult.total.toLocaleString()}원`);

db.close();
console.log('\nDone!');
