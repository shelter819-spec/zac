const Database = require('better-sqlite3');
const db = new Database('./dev.db');
const rows = db.prepare(`
  SELECT c.id, c.name, c.type, sc.id as scId, sc.name as scName 
  FROM Category c JOIN SubCategory sc ON sc.categoryId = c.id 
  ORDER BY c.type, c.sortOrder, sc.sortOrder
`).all();
console.log(JSON.stringify(rows, null, 2));

// Also check 목적헌금 from March 2026
const mokjeok = db.prepare(`
  SELECT t.date, t.amount, t.donorName, t.memo
  FROM [Transaction] t 
  JOIN [SubCategory] sc ON t.subCategoryId = sc.id
  WHERE sc.name = '목적헌금' AND t.date >= '2026-02-15'
  ORDER BY t.date
`).all();
console.log('\n목적헌금 from 2026-03 period:');
mokjeok.forEach(t => console.log(t.date.substring(0,10), t.amount, t.donorName, t.memo));
console.log('Total:', mokjeok.reduce((s,t) => s + t.amount, 0));

db.close();
