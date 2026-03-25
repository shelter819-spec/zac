const Database = require('better-sqlite3');
const path = require('path');

const db = new Database(path.join(__dirname, '..', 'dev.db'));

console.log('=== 데이터 검증 ===\n');

// 1. Total count
const total = db.prepare('SELECT COUNT(*) as c FROM [Transaction]').get().c;
console.log('총 트랜잭션:', total, '건\n');

// 2. By account
const byAccount = db.prepare(`
  SELECT t.accountId, a.name, COUNT(*) as cnt, SUM(t.amount) as total
  FROM [Transaction] t
  JOIN Account a ON t.accountId = a.id
  GROUP BY t.accountId
`).all();
console.log('=== 계정별 ===');
byAccount.forEach(r => console.log(`  ${r.name}: ${r.cnt}건, ${r.total.toLocaleString()}원`));

// 3. By month
console.log('\n=== 월별 건수 ===');
const byMonth = db.prepare(`
  SELECT substr(date, 1, 7) as ym, COUNT(*) as cnt, SUM(amount) as total
  FROM [Transaction]
  GROUP BY ym ORDER BY ym
`).all();
byMonth.forEach(r => console.log(`  ${r.ym}: ${r.cnt}건, ${r.total.toLocaleString()}원`));

// 4. Memo stats
const memoStats = db.prepare(`
  SELECT 
    COUNT(CASE WHEN memo != '' THEN 1 END) as withMemo,
    COUNT(CASE WHEN memo = '' THEN 1 END) as noMemo
  FROM [Transaction]
`).get();
console.log(`\n=== 메모 현황 ===`);
console.log(`  메모 있음: ${memoStats.withMemo}건`);
console.log(`  메모 없음: ${memoStats.noMemo}건`);

// 5. Sample with memo
console.log('\n=== 메모 샘플 (5건) ===');
const samples = db.prepare(`
  SELECT description, memo, amount, donorName
  FROM [Transaction]
  WHERE memo != ''
  LIMIT 5
`).all();
samples.forEach(s => {
  console.log(`  내용: "${s.description}" | 메모: "${s.memo}" | 금액: ${s.amount.toLocaleString()}원 | 헌금자: "${s.donorName}"`);
});

// 6. Income/Expense breakdown by category type
const cats = db.prepare('SELECT sc.id, c.type FROM SubCategory sc JOIN Category c ON sc.categoryId = c.id').all();
const incIds = cats.filter(c => c.type === 'income').map(c => c.id);
const expIds = cats.filter(c => c.type === 'expense').map(c => c.id);

const incData = db.prepare(`SELECT COUNT(*) as c, SUM(amount) as s FROM [Transaction] WHERE subCategoryId IN (${incIds.join(',')})`).get();
const expData = db.prepare(`SELECT COUNT(*) as c, SUM(amount) as s FROM [Transaction] WHERE subCategoryId IN (${expIds.join(',')})`).get();

console.log('\n=== 수입/지출 요약 ===');
console.log(`  수입: ${incData.c}건, ${incData.s.toLocaleString()}원`);
console.log(`  지출: ${expData.c}건, ${expData.s.toLocaleString()}원`);

// 7. Check for March 2026 - should only have church (accountId=1)
console.log('\n=== 2026-03 검증 (교회만 있어야 함) ===');
const mar2026 = db.prepare(`
  SELECT t.accountId, a.name, COUNT(*) as cnt
  FROM [Transaction] t
  JOIN Account a ON t.accountId = a.id
  WHERE date >= '2026-02-01' AND date < '2026-04-01'
  GROUP BY t.accountId
`).all();
if (mar2026.length === 0) {
  console.log('  2026-03 데이터 없음 (확인 필요)');
} else {
  mar2026.forEach(r => console.log(`  ${r.name}: ${r.cnt}건`));
}

db.close();
console.log('\n검증 완료!');
