const Database = require('better-sqlite3');
const db = new Database('dev.db');

// Non-person entries to remove from member list
const nonPersonPatterns = [
    '회입', '이자', '캐시백', '커피', '재정', '잔액', '판매', '목적',
    '조명', '기금', '선교', '예배', '회비', '제빙기', '음식물',
    '체크카드', '학교', '신우회', '산단', '지부', '또래',
    '발전기금', '정기이자', '은행이자', '이자세입', '인덕션',
    '남은재정', '또래모임잔액', '장년부 또래',
    '10월 회입', '1월 회입', '2월 회입', '3월 회입', '4월 회입',
    '5월 회입', '6월 회입', '7월 회입', '8월 회입', '9월 회입',
    'ERICA채플기금', '에리카산단 기타등등', '예전단 수원지부',
    '수련회 회비', '중국예배', '중국예배12월', '중국인예배',
    '목적헌금(조명)', '조명목적', '제빙기 목적',
    '창천 다비다선교', '창천 에스더선교회', '창천교회',
    '창천교회마르다선교회', '창천로이스', '창천루디아',
    '창천미리암', '창천사라선교회', '창천총여선교회',
    '창천유니게', '창천유니지경숙',
    '체크카드 캐시백', '체크카드캐시백', '캐시백',
    '커피', '커피 후원', '커피(10.17까지)',
    '학교회입', '회입', '무기명',
    '신우회', '신우회(조명)', '음식물처리기', '인덕션 판매',
];

// Also remove entries with these exact names that were added
const toDelete = [];
const members = db.prepare('SELECT id, name FROM "Member"').all();

for (const m of members) {
    const name = m.name;
    if (nonPersonPatterns.includes(name)) {
        toDelete.push(m);
        continue;
    }
    // Also check if name contains non-person keywords
    if (/^(이자|회입|캐시백|커피|재정|기금|선교|예배|회비|목적|조명|산단)/.test(name) ||
        /회입$/.test(name) ||
        /이자$/.test(name) ||
        /캐시백$/.test(name)) {
        toDelete.push(m);
    }
}

console.log(`=== 삭제할 비인물 항목: ${toDelete.length}개 ===`);
toDelete.forEach(m => console.log(`  ❌ ${m.name} (ID: ${m.id})`));

// Delete non-person entries
const deleteStmt = db.prepare('DELETE FROM "Member" WHERE id = ?');
for (const m of toDelete) {
    deleteStmt.run(m.id);
}

// Also clean up duplicate-like entries
// "이영진김미정", "이영진/김미정", "이영진SFC예희", etc -> these are notes, not separate people
const dupePatterns = [
    '이영진김미정', '이영진/김미정', '이영진SFC예희', '이영진 동아리간사목적',
    '임금순(김진명)', '임금순/김진명', '이근구김인옥',
    '김미정(CCC박혜빈목적)', '권태원(조명)',
    '김예닮(김종성집사)', '한윤우(서종아가페)',
    '김세준(양진숙교수님 딸 가정)',
    '정영수(창천)', '정윤형 명창',
    '정기이자(세이프박스)',
    '스텔라 LITONG',
    '강연자.유민',
    // Church-related
    '창천김명분', '창천신중자', '창천지경숙',
];

const dupMembers = db.prepare('SELECT id, name FROM "Member"').all();
let dupeCount = 0;
for (const m of dupMembers) {
    if (dupePatterns.includes(m.name)) {
        deleteStmt.run(m.id);
        console.log(`  ❌ (중복/참고) ${m.name}`);
        dupeCount++;
    }
}

// Show remaining members
const remaining = db.prepare('SELECT id, name FROM "Member" ORDER BY name').all();
console.log(`\n=== 최종 교인 명부: ${remaining.length}명 ===`);
remaining.forEach((m, i) => console.log(`  ${i + 1}. ${m.name} (ID: ${m.id})`));

db.close();
