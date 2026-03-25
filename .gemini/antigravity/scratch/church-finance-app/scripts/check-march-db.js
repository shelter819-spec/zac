const Database = require('better-sqlite3');
const db = new Database('./dev.db');

const marchData = db.prepare(`
  SELECT t.id, t.date, t.amount, t.description, t.memo, t.donorName, t.needsReceipt,
         a.name as accountName,
         c.name as categoryName, c.type as categoryType,
         sc.name as subcategoryName
  FROM "Transaction" t 
  LEFT JOIN "Account" a ON t.accountId = a.id
  LEFT JOIN "SubCategory" sc ON t.subCategoryId = sc.id
  LEFT JOIN "Category" c ON sc.categoryId = c.id
  WHERE t.date >= '2026-02-15' AND t.date <= '2026-03-14'
  ORDER BY t.date, t.amount
`).all();

const income = marchData.filter(t => t.categoryType === 'income');
const expense = marchData.filter(t => t.categoryType === 'expense');
const ci = income.filter(t => t.accountName === '교회');
const ce = expense.filter(t => t.accountName === '교회');
const cpe = expense.filter(t => t.accountName === '교목실');

console.log('=== DB SUMMARY (2/15~3/14) ===');
console.log('Church income:', ci.length, 'rows, sum:', ci.reduce((s,t) => s + t.amount, 0));
console.log('Church expense:', ce.length, 'rows, sum:', ce.reduce((s,t) => s + t.amount, 0));
console.log('Chaplaincy expense:', cpe.length, 'rows, sum:', cpe.reduce((s,t) => s + t.amount, 0));

// March-only (3/1~3/14)
const marCI = ci.filter(t => t.date >= '2026-03-01');
const marCE = ce.filter(t => t.date >= '2026-03-01');
console.log('\n=== March only (3/1~3/14) ===');
console.log('Church income:', marCI.length, 'rows, sum:', marCI.reduce((s,t) => s + t.amount, 0));
console.log('Church expense:', marCE.length, 'rows, sum:', marCE.reduce((s,t) => s + t.amount, 0));

// March-only details
console.log('\n--- March Income ---');
marCI.forEach(t => {
  console.log(t.date.substring(0,10), '|', t.amount, '|', t.donorName || t.description, '|', t.subcategoryName, '| receipt:', t.needsReceipt ? 'O' : '-');
});

console.log('\n--- March Expense ---');
marCE.forEach(t => {
  console.log(t.date.substring(0,10), '|', t.amount, '|', t.description, '|', t.subcategoryName, '| memo:', t.memo || '-');
});

// Check for 3/4~3/8 entries specifically
console.log('\n=== MISSING CHECK: entries after 3/1 ===');
const after31 = marchData.filter(t => t.date > '2026-03-01');
console.log('Entries after 3/1:', after31.length);
after31.forEach(t => {
  console.log(t.date.substring(0,10), '|', t.categoryType, '|', t.amount, '|', t.description || t.donorName, '|', t.subcategoryName);
});

db.close();
