const Database = require('better-sqlite3');
const path = require('path');

const db = new Database(path.join(__dirname, '..', 'dev.db'));

// Check chaplaincy data in March 2026 range
const rows = db.prepare(`
  SELECT t.date, t.amount, t.description, t.memo, a.name as account
  FROM [Transaction] t
  JOIN Account a ON t.accountId = a.id
  WHERE t.accountId = 2 AND t.date >= '2026-02-15'
  ORDER BY t.date
`).all();

console.log('교목실 2026-02-15 이후 데이터:');
rows.forEach(r => {
  console.log(`  ${r.date.substring(0,10)} | ${r.amount.toLocaleString()}원 | ${r.description} | ${r.memo}`);
});
console.log(`합계: ${rows.length}건\n`);

// Also check the 2026-02 sheet data range
const feb2026 = db.prepare(`
  SELECT t.date, t.amount, t.description, t.memo, a.name as account
  FROM [Transaction] t
  JOIN Account a ON t.accountId = a.id
  WHERE t.accountId = 2 AND t.date >= '2026-01-15' AND t.date < '2026-02-15'
  ORDER BY t.date
`).all();
console.log('교목실 2026-01-15 ~ 2026-02-14 데이터:');
console.log(`합계: ${feb2026.length}건`);

db.close();
