// Import Korean members from xlsx into the church finance app
const XLSX = require('xlsx');
const path = require('path');

const BASE = 'http://localhost:3000/api/members';

async function importMembers() {
    console.log('=== 한국인 교인 임포트 시작 ===\n');

    // 1. Read the xlsx file
    const filePath = path.resolve(__dirname, '..', '교인등록카드 정리.xlsx');
    const workbook = XLSX.readFile(filePath);
    const sheet = workbook.Sheets['한국인'];
    const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });

    // Row 0: empty, Row 1: headers, Row 2+: data
    // Columns: [0]번호 [1]이름 [2]생년월일 [3]학과 [4]학년 [5]핸드폰 [6]결혼여부 
    //          [7]신급 [8]신앙년수 [9]주소 [10]이메일 [11]비상연락(관계) 
    //          [12]본가주소 [13]다니던 교회 [14]직분 [15]인도자 [16]셀 [17]희망봉사

    // 2. Check existing members to avoid duplicates
    console.log('1. 기존 교인 목록 확인...');
    const existingRes = await fetch(BASE);
    const existingMembers = await existingRes.json();
    const existingNames = new Set(existingMembers.map(m => m.name));
    console.log(`   기존 교인: ${existingMembers.length}명\n`);

    // 3. Import each Korean member
    console.log('2. 한국인 교인 등록 시작...');
    let imported = 0;
    let skipped = 0;
    let failed = 0;

    for (let i = 2; i < rows.length; i++) {
        const row = rows[i];
        const name = String(row[1] || '').trim();
        
        if (!name) {
            continue; // Skip empty rows
        }

        // Check for duplicates
        if (existingNames.has(name)) {
            console.log(`   ⏭ ${name} — 이미 등록됨, 건너뜀`);
            skipped++;
            continue;
        }

        // Build memo from extra fields
        const memoFields = [];
        const birthDate = String(row[2] || '').trim();
        const department = String(row[3] || '').trim();
        const grade = String(row[4] || '').trim();
        const married = String(row[6] || '').trim();
        const faithLevel = String(row[7] || '').trim();
        const faithYears = String(row[8] || '').trim();
        const email = String(row[10] || '').trim();
        const emergency = String(row[11] || '').trim();
        const homeAddress = String(row[12] || '').trim();
        const prevChurch = String(row[13] || '').trim();
        const position = String(row[14] || '').trim();
        const leader = String(row[15] || '').trim();
        const cell = String(row[16] || '').trim();
        const service = String(row[17] || '').trim();

        if (birthDate) memoFields.push(`생년월일: ${birthDate}`);
        if (department) memoFields.push(`학과: ${department}`);
        if (grade) memoFields.push(`학년: ${grade}`);
        if (married) memoFields.push(`결혼: ${married}`);
        if (faithLevel) memoFields.push(`신급: ${faithLevel}`);
        if (faithYears) memoFields.push(`신앙년수: ${faithYears}`);
        if (email) memoFields.push(`이메일: ${email}`);
        if (emergency) memoFields.push(`비상연락: ${emergency}`);
        if (homeAddress) memoFields.push(`본가: ${homeAddress}`);
        if (prevChurch) memoFields.push(`다니던 교회: ${prevChurch}`);
        if (position) memoFields.push(`직분: ${position}`);
        if (leader) memoFields.push(`인도자: ${leader}`);
        if (cell) memoFields.push(`셀: ${cell}`);
        if (service) memoFields.push(`희망봉사: ${service}`);

        const phone = String(row[5] || '').trim();
        const address = String(row[9] || '').trim();

        try {
            const res = await fetch(BASE, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    name,
                    phone,
                    address,
                    memo: memoFields.join(' | '),
                }),
            });

            if (res.ok) {
                console.log(`   ✓ [${row[0]}] ${name} (${phone || '-'})`);
                imported++;
                existingNames.add(name); // prevent same-name duplicates within file
            } else {
                const err = await res.json();
                console.log(`   ✗ [${row[0]}] ${name} — ${err.error || 'unknown error'}`);
                failed++;
            }
        } catch (err) {
            console.log(`   ✗ [${row[0]}] ${name} — 네트워크 오류`);
            failed++;
        }
    }

    console.log(`\n=== 결과 ===`);
    console.log(`등록 완료: ${imported}명`);
    console.log(`건너뜀: ${skipped}명`);
    console.log(`실패: ${failed}명`);

    // 4. Verify total
    const finalRes = await fetch(BASE);
    const finalMembers = await finalRes.json();
    console.log(`\n현재 총 교인 수: ${finalMembers.length}명`);
    console.log('\n=== 임포트 완료 ===');
}

importMembers().catch(console.error);
