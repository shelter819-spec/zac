const Database = require('better-sqlite3');
const db = new Database('dev.db');

console.log('=== Categories ===');
const categories = db.prepare('SELECT id, name, type FROM Category ORDER BY type, id').all();
categories.forEach(c => console.log(`  [${c.id}] ${c.name} (${c.type})`));

console.log('\n=== SubCategories ===');
const subs = db.prepare('SELECT s.id, s.name, s.categoryId, c.name as catName, c.type FROM SubCategory s JOIN Category c ON s.categoryId = c.id ORDER BY c.type, c.id, s.id').all();
subs.forEach(s => console.log(`  [${s.id}] ${s.name} -> ${s.catName} (${s.type})`));

console.log('\n=== Accounts ===');
const accounts = db.prepare('SELECT id, name, type FROM Account').all();
accounts.forEach(a => console.log(`  [${a.id}] ${a.name} (${a.type})`));

console.log('\n=== March 2026 Transaction Count ===');
const marchCount = db.prepare("SELECT COUNT(*) as cnt FROM \"Transaction\" WHERE date >= '2026-03-01' AND date < '2026-04-01'").get();
console.log(`  March transactions: ${marchCount.cnt}`);

db.close();
