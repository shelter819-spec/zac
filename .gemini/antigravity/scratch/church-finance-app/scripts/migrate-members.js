// Migrate existing Korean members from memo to proper columns + import international students
const XLSX = require('xlsx');
const path = require('path');

const BASE = 'http://localhost:3001/api/members';

async function run() {
    console.log('=== 교인 데이터 마이그레이션 + 유학생 임포트 ===\n');

    // 1. Re-import ALL Korean members with proper fields (overwrite existing)
    console.log('1. 한국인 교인 데이터 재임포트 (기존 메모 → 개별 컬럼)...');
    const filePath = path.resolve(__dirname, '..', '교인등록카드 정리.xlsx');
    const workbook = XLSX.readFile(filePath);

    // Process Korean sheet
    const koreanSheet = workbook.Sheets['한국인'];
    const koreanRows = XLSX.utils.sheet_to_json(koreanSheet, { header: 1, defval: '' });

    // Get existing members
    const existingRes = await fetch(BASE);
    const existingMembers = await existingRes.json();
    const existingByName = {};
    for (const m of existingMembers) {
        existingByName[m.name] = m;
    }

    let updated = 0, created = 0;

    for (let i = 2; i < koreanRows.length; i++) {
        const row = koreanRows[i];
        const name = String(row[1] || '').trim();
        if (!name) continue;

        const memberData = {
            name,
            memberType: 'korean',
            phone: String(row[5] || '').trim(),
            address: String(row[9] || '').trim(),
            birthDate: String(row[2] || '').trim(),
            department: String(row[3] || '').trim(),
            grade: String(row[4] || '').trim(),
            maritalStatus: String(row[6] || '').trim(),
            faithLevel: String(row[7] || '').trim(),
            faithYears: String(row[8] || '').trim(),
            email: String(row[10] || '').trim(),
            emergencyContact: String(row[11] || '').trim(),
            homeAddress: String(row[12] || '').trim(),
            previousChurch: String(row[13] || '').trim(),
            position: String(row[14] || '').trim(),
            leader: String(row[15] || '').trim(),
            cell: String(row[16] || '').trim(),
            servicePreference: String(row[17] || '').trim(),
            memo: '', // Clear memo since data is now in proper columns
        };

        const existing = existingByName[name];
        if (existing) {
            // Update existing member with proper columns
            const res = await fetch(`${BASE}/${existing.id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(memberData),
            });
            if (res.ok) {
                updated++;
                console.log(`   ✓ 업데이트 [${row[0]}] ${name}`);
            } else {
                console.log(`   ✗ 업데이트 실패 [${row[0]}] ${name}`);
            }
        } else {
            // Create new
            const res = await fetch(BASE, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(memberData),
            });
            if (res.ok) {
                created++;
                console.log(`   ✓ 신규등록 [${row[0]}] ${name}`);
            } else {
                console.log(`   ✗ 신규등록 실패 [${row[0]}] ${name}`);
            }
        }
    }
    console.log(`\n   한국인 결과: 업데이트 ${updated}명, 신규 ${created}명\n`);

    // 2. Import international students
    console.log('2. 유학생 교인 데이터 임포트...');
    const intlSheet = workbook.Sheets['유학생'];
    const intlRows = XLSX.utils.sheet_to_json(intlSheet, { header: 1, defval: '' });

    // Refresh existing member list
    const refreshRes = await fetch(BASE);
    const refreshedMembers = await refreshRes.json();
    const refreshedByName = {};
    for (const m of refreshedMembers) {
        refreshedByName[m.name] = m;
    }

    let intlCreated = 0, intlUpdated = 0;

    for (let i = 2; i < intlRows.length; i++) {
        const row = intlRows[i];
        const name = String(row[1] || '').trim();
        if (!name) continue;

        const memberData = {
            name,
            memberType: 'international',
            phone: String(row[5] || '').trim(),
            address: String(row[9] || '').trim(),
            birthDate: String(row[2] || '').trim(),
            department: String(row[3] || '').trim(),
            grade: String(row[4] || '').trim(),
            maritalStatus: String(row[6] || '').trim(),
            faithLevel: String(row[7] || '').trim(),
            faithYears: String(row[8] || '').trim(),
            email: String(row[10] || '').trim(),
            emergencyContact: String(row[11] || '').trim(),
            homeAddress: String(row[12] || '').trim(),
            previousChurch: String(row[13] || '').trim(),
            position: String(row[14] || '').trim(),
            leader: String(row[15] || '').trim(),
            cell: String(row[16] || '').trim(),
            servicePreference: String(row[17] || '').trim(),
            memo: '',
        };

        const existing = refreshedByName[name];
        if (existing) {
            const res = await fetch(`${BASE}/${existing.id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(memberData),
            });
            if (res.ok) {
                intlUpdated++;
                console.log(`   ✓ 업데이트 [${row[0]}] ${name}`);
            }
        } else {
            const res = await fetch(BASE, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(memberData),
            });
            if (res.ok) {
                intlCreated++;
                console.log(`   ✓ 신규등록 [${row[0]}] ${name}`);
            }
        }
    }
    console.log(`\n   유학생 결과: 업데이트 ${intlUpdated}명, 신규 ${intlCreated}명\n`);

    // 3. Summary
    const finalRes = await fetch(BASE);
    const finalMembers = await finalRes.json();
    const koreanCount = finalMembers.filter(m => m.memberType === 'korean').length;
    const intlCount = finalMembers.filter(m => m.memberType === 'international').length;
    const otherCount = finalMembers.filter(m => !['korean', 'international'].includes(m.memberType)).length;

    console.log('=== 최종 결과 ===');
    console.log(`총 교인 수: ${finalMembers.length}명`);
    console.log(`  한국인: ${koreanCount}명`);
    console.log(`  유학생: ${intlCount}명`);
    if (otherCount > 0) console.log(`  기타: ${otherCount}명`);
    console.log('\n=== 완료 ===');
}

run().catch(console.error);
