const Database = require('better-sqlite3');
const db = new Database('dev.db');
try {
    db.exec('ALTER TABLE Member ADD COLUMN familyGroupId INTEGER');
    console.log('Added familyGroupId column');
} catch (e) {
    console.log('Column may already exist:', e.message);
}
db.close();
