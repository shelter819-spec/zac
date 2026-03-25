const Database = require('better-sqlite3');
const db = new Database('./dev.db');
db.prepare('DELETE FROM Budget').run();
console.log('Cleared budget data');
db.close();
