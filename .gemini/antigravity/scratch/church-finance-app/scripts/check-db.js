const Database = require('better-sqlite3');
const path = require('path');
const os = require('os');

// Check project dev.db
const projectDb = new Database(path.join(__dirname, '..', 'dev.db'));
const appDataDb = new Database(path.join(os.homedir(), 'AppData', 'Roaming', 'church-finance-app', 'dev.db'));

function checkDb(label, db) {
    console.log(`\n=== ${label} ===`);
    const tables = db.prepare("SELECT name FROM sqlite_master WHERE type='table'").all();
    console.log('Tables:', tables.map(t => t.name).join(', '));

    const txCount = db.prepare('SELECT COUNT(*) as cnt FROM "Transaction"').get();
    console.log('Transactions:', txCount.cnt);

    const income = db.prepare("SELECT SUM(amount) as total FROM \"Transaction\" t JOIN \"SubCategory\" sc ON t.\"subCategoryId\"=sc.id JOIN \"Category\" c ON sc.\"categoryId\"=c.id WHERE c.type='income'").get();
    console.log('Total Income:', income.total);

    const expense = db.prepare("SELECT SUM(amount) as total FROM \"Transaction\" t JOIN \"SubCategory\" sc ON t.\"subCategoryId\"=sc.id JOIN \"Category\" c ON sc.\"categoryId\"=c.id WHERE c.type='expense'").get();
    console.log('Total Expense:', expense.total);

    const members = db.prepare('SELECT COUNT(*) as cnt FROM "Member"').get();
    console.log('Members:', members.cnt);

    const accounts = db.prepare('SELECT * FROM "Account"').all();
    console.log('Accounts:', accounts.map(a => `${a.name}(${a.type})`).join(', '));

    const categories = db.prepare('SELECT * FROM "Category"').all();
    console.log('Categories:', categories.length);

    const notes = db.prepare('SELECT COUNT(*) as cnt FROM "Note"').get();
    console.log('Notes:', notes.cnt);

    const budgets = db.prepare('SELECT COUNT(*) as cnt FROM "Budget"').get();
    console.log('Budgets:', budgets.cnt);

    // Check date range
    const dateRange = db.prepare('SELECT MIN(date) as minDate, MAX(date) as maxDate FROM "Transaction"').get();
    console.log('Date range:', dateRange.minDate, 'to', dateRange.maxDate);
}

checkDb('PROJECT dev.db', projectDb);
checkDb('INSTALLED APP dev.db', appDataDb);

projectDb.close();
appDataDb.close();
