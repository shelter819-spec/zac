const Database = require('better-sqlite3');
const db = new Database('dev.db');

// 1. Get all unique donor names from transactions
const donors = db.prepare(`
    SELECT DISTINCT donorName 
    FROM "Transaction" 
    WHERE donorName IS NOT NULL AND donorName != '' AND donorName != '무명'
    ORDER BY donorName
`).all();

console.log(`=== 거래 기록에서 발견된 고유 헌금자 이름: ${donors.length}명 ===`);
donors.forEach((d, i) => console.log(`  ${i + 1}. ${d.donorName}`));

// 2. Get existing members
const existingMembers = db.prepare(`SELECT id, name FROM "Member"`).all();
console.log(`\n=== 현재 교인 명부: ${existingMembers.length}명 ===`);
existingMembers.forEach(m => console.log(`  - ${m.name} (ID: ${m.id})`));

// 3. Find names NOT already in member list
// Handle comma-separated names like "이영진,김미정" -> split into individual names
const existingNames = new Set(existingMembers.map(m => m.name));
const newNames = new Set();

for (const d of donors) {
    const names = d.donorName.split(',').map(n => n.trim()).filter(n => n && n !== '무명');
    for (const name of names) {
        if (!existingNames.has(name)) {
            newNames.add(name);
        }
    }
}

console.log(`\n=== 교인 명부에 없는 새 이름: ${newNames.size}명 ===`);
const sortedNewNames = Array.from(newNames).sort();
sortedNewNames.forEach((name, i) => console.log(`  ${i + 1}. ${name}`));

// 4. Insert new members
const insertStmt = db.prepare(`
    INSERT INTO "Member" (name, residentNumber, phone, address, postalCode, memo, createdAt, updatedAt)
    VALUES (?, '', '', '', '', '', datetime('now'), datetime('now'))
`);

let insertCount = 0;
for (const name of sortedNewNames) {
    try {
        insertStmt.run(name);
        insertCount++;
    } catch (e) {
        console.log(`  ⚠ "${name}" 추가 실패: ${e.message}`);
    }
}

console.log(`\n✅ ${insertCount}명의 교인이 새로 등록되었습니다.`);

// 5. Show final member count
const finalCount = db.prepare(`SELECT COUNT(*) as cnt FROM "Member"`).get();
console.log(`📋 최종 교인 명부: ${finalCount.cnt}명`);

db.close();
