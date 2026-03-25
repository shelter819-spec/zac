// Script to clear all transactions and insert sheet data
// Run with: node scripts/import-sheet-data.js

const BASE_URL = 'http://localhost:3000';

async function main() {
    console.log('=== Clearing existing transactions ===');

    // Get all existing transactions
    const txRes = await fetch(`${BASE_URL}/api/transactions?month=2026-02`);
    const txs = await txRes.json();

    // Also get January transactions  
    const txRes1 = await fetch(`${BASE_URL}/api/transactions?month=2026-01`);
    const txs1 = await txRes1.json();

    // Also get any other month transactions
    const allMonths = ['2025-12', '2025-11', '2025-10', '2026-03'];
    for (const m of allMonths) {
        const r = await fetch(`${BASE_URL}/api/transactions?month=${m}`);
        const t = await r.json();
        if (Array.isArray(t)) txs.push(...t);
    }
    if (Array.isArray(txs1)) txs.push(...txs1);

    // Delete all
    const allTxs = [...new Map(txs.map(t => [t.id, t])).values()];
    console.log(`Found ${allTxs.length} transactions to delete`);
    for (const tx of allTxs) {
        await fetch(`${BASE_URL}/api/transactions/${tx.id}`, { method: 'DELETE' });
    }
    console.log('All transactions deleted.');

    // Get categories and subcategories for mapping
    const catRes = await fetch(`${BASE_URL}/api/categories`);
    const categories = await catRes.json();

    // Build subcategory lookup
    const subCatMap = {};
    for (const cat of categories) {
        for (const sub of cat.subCategories) {
            subCatMap[`${cat.type}:${sub.name}`] = sub.id;
            // Also map by just name for convenience
            if (!subCatMap[sub.name]) subCatMap[sub.name] = sub.id;
        }
    }

    console.log('SubCategory map:', Object.keys(subCatMap).join(', '));

    // Map sheet categories to our subcategory IDs
    // Income categories from sheet: 주일 헌금, 십일조, 감사헌금, 목적헌금, 절기헌금, 이자
    // Expense categories from sheet: 운영, 복리후생, 학교회입, 찬양팀 사례, 국내 선교, 캠퍼스 선교, 교회 사역, 목회활동, 대외협력, 유지보수, 경조비, 예배 준비

    const incomeMap = {
        '주일 헌금': subCatMap['income:주일 헌금'] || subCatMap['주일 헌금'],
        '십일조': subCatMap['income:십일조'] || subCatMap['십일조'],
        '감사헌금': subCatMap['income:감사헌금'] || subCatMap['감사헌금'],
        '목적헌금': subCatMap['income:목적헌금'] || subCatMap['목적헌금'],
        '절기헌금': subCatMap['income:절기헌금'] || subCatMap['절기헌금'],
        '이자': subCatMap['income:이자'] || subCatMap['이자'],
    };

    const expenseMap = {
        '운영': subCatMap['expense:운영'] || subCatMap['운영'],
        '복리후생': subCatMap['expense:복리후생'] || subCatMap['복리후생'],
        '학교회입': subCatMap['expense:학교회입'] || subCatMap['학교회입'],
        '찬양팀 사례': subCatMap['expense:찬양팀 사례'] || subCatMap['찬양팀 사례'],
        '국내 선교': subCatMap['expense:국내 선교'] || subCatMap['국내 선교'],
        '캠퍼스 선교': subCatMap['expense:캠퍼스 선교'] || subCatMap['캠퍼스 선교'],
        '교회 사역': subCatMap['expense:교회 사역'] || subCatMap['교회 사역'],
        '목회활동': subCatMap['expense:목회활동'] || subCatMap['목회활동'],
        '대외협력': subCatMap['expense:대외협력'] || subCatMap['대외협력'],
        '유지보수': subCatMap['expense:유지보수비'] || subCatMap['유지보수비'],
        '유지보수비': subCatMap['expense:유지보수비'] || subCatMap['유지보수비'],
        '경조비': subCatMap['expense:경조비'] || subCatMap['경조비'],
        '예배 준비': subCatMap['expense:예배 준비'] || subCatMap['예배 준비'],
        '수련회': subCatMap['expense:수련회'] || subCatMap['수련회'],
        '구제 사역': subCatMap['expense:구제 사역'] || subCatMap['구제 사역'],
        '외부강사 사례': subCatMap['expense:외부강사 사례'] || subCatMap['외부강사 사례'],
        '식사 준비': subCatMap['expense:식사 준비'] || subCatMap['식사 준비'],
    };

    console.log('Income map:', JSON.stringify(incomeMap));
    console.log('Expense map:', JSON.stringify(expenseMap));

    // Account IDs
    const CHURCH = 1;  // 교회
    const CHAPLAINCY = 2;  // 교목실

    // ============ CHURCH EXPENSES (교회 지출) ============
    const churchExpenses = [
        { date: '2026-01-15', amount: 4000, desc: '우정사업본부(우체국)', cat: '운영' },
        { date: '2026-01-20', amount: 148000, desc: "영화'부흥' 식사", cat: '복리후생' },
        { date: '2026-01-22', amount: 57000, desc: '회입', cat: '학교회입', memo: '정은혜' },
        { date: '2026-01-25', amount: 750000, desc: '찬양팀사례', cat: '찬양팀 사례', memo: '윤서, 하은, 모세, 태준, 민' },
        { date: '2026-01-25', amount: 100000, desc: '엠포레 국내선교', cat: '국내 선교' },
        { date: '2026-01-26', amount: 49500, desc: 'SK텔레캅', cat: '운영' },
        { date: '2026-01-28', amount: 1240000, desc: '새학기 브로셔 디자인비', cat: '캠퍼스 선교' },
        { date: '2026-01-28', amount: 80000, desc: '다솜관 근로', cat: '운영', memo: '편다은' },
        { date: '2026-01-31', amount: 240000, desc: '헌신자 선물', cat: '교회 사역', memo: '스타벅스 상품권12개(미참석자)' },
        { date: '2026-02-01', amount: 100000, desc: '사역지원금', cat: '복리후생', memo: '간사' },
        { date: '2026-02-01', amount: 100000, desc: '목회활동비', cat: '목회활동', memo: '전도사' },
        { date: '2026-02-03', amount: 100000, desc: '스티커 디자인', cat: '캠퍼스 선교' },
        { date: '2026-02-04', amount: 45080, desc: '스티커 인쇄', cat: '캠퍼스 선교' },
        { date: '2026-02-06', amount: 65000, desc: '교회 비닐봉투', cat: '캠퍼스 선교', memo: '새학기 전도용' },
        { date: '2026-02-07', amount: 4000, desc: '기독신물 월간 구독료', cat: '운영' },
        { date: '2026-02-09', amount: 37000, desc: '나영전시 꽃다발', cat: '캠퍼스 선교' },
        { date: '2026-02-09', amount: 46000, desc: '목회활동비', cat: '목회활동', memo: '목사' },
        { date: '2026-02-10', amount: 15600, desc: '장현빈 병문안', cat: '캠퍼스 선교' },
        { date: '2026-02-10', amount: 3450000, desc: '1월 회입', cat: '학교회입' },
        { date: '2026-02-10', amount: 300000, desc: '외국인사역 지원', cat: '캠퍼스 선교' },
        { date: '2026-02-10', amount: 6410, desc: '자모실 데코', cat: '유지보수비' },
        { date: '2026-02-10', amount: 129180, desc: '명절선물', cat: '경조비', memo: '기획운영위원' },
        { date: '2026-02-10', amount: 260350, desc: '아크릴판 구매', cat: '캠퍼스 선교', memo: '새학기 홍보용' },
        { date: '2026-02-11', amount: 156750, desc: '현수막 디자인', cat: '캠퍼스 선교', memo: '새학기 홍보용' },
        { date: '2026-02-11', amount: 17200, desc: '교회 입간판 배너', cat: '캠퍼스 선교', memo: '새학기 홍보용' },
        { date: '2026-02-12', amount: 4000, desc: '후원자 택배배송', cat: '대외협력', memo: '신정흠' },
        { date: '2026-02-13', amount: 47400, desc: '무슬림 기도책자', cat: '교회 사역' },
        { date: '2026-02-13', amount: 500000, desc: '영상제작 잔금', cat: '캠퍼스 선교', memo: '홍보영상' },
        { date: '2026-02-13', amount: 45580, desc: '외국인사역 배너', cat: '캠퍼스 선교' },
    ];

    // ============ CHURCH INCOME (교회 수입) ============
    const churchIncome = [
        { date: '2026-01-15', amount: 100000, donor: '이효순', cat: '목적헌금', receipt: false },
        { date: '2026-01-18', amount: 4000, donor: '황병주', cat: '주일 헌금', receipt: false },
        { date: '2026-01-18', amount: 100000, donor: '이영진', cat: '십일조', receipt: false },
        { date: '2026-01-18', amount: 10000, donor: '이영진', cat: '주일 헌금', receipt: false },
        { date: '2026-01-18', amount: 10000, donor: '주정현', cat: '주일 헌금', receipt: false },
        { date: '2026-01-18', amount: 5000, donor: '정기윤', cat: '주일 헌금', receipt: false },
        { date: '2026-01-18', amount: 300000, donor: '권태원', cat: '목적헌금', receipt: true },
        { date: '2026-01-18', amount: 5000, donor: '장지현', cat: '주일 헌금', receipt: false },
        { date: '2026-01-18', amount: 50000, donor: '지대웅', cat: '주일 헌금', receipt: false },
        { date: '2026-01-18', amount: 10000, donor: '박재범', cat: '주일 헌금', receipt: true },
        { date: '2026-01-18', amount: 20000, donor: '임금순,김진명', cat: '주일 헌금', receipt: true },
        { date: '2026-01-18', amount: 3000, donor: '이하닮', cat: '주일 헌금', receipt: false },
        { date: '2026-01-18', amount: 14000, donor: '무명', cat: '주일 헌금', receipt: false },
        { date: '2026-01-20', amount: 300, donor: '캐시백', cat: '이자', receipt: false },
        { date: '2026-01-22', amount: 830000, donor: '신정흠', cat: '십일조', receipt: true },
        { date: '2026-01-23', amount: 220000, donor: '정기윤', cat: '십일조', receipt: true },
        { date: '2026-01-23', amount: 100000, donor: '창천지경숙', cat: '목적헌금', receipt: false },
        { date: '2026-01-24', amount: 5492, donor: '이자', cat: '이자', receipt: false },
        { date: '2026-01-25', amount: 200000, donor: '장지현', cat: '십일조', receipt: true },
        { date: '2026-01-25', amount: 4000, donor: '황병주', cat: '주일 헌금', receipt: false },
        { date: '2026-01-25', amount: 300000, donor: '이영진', cat: '십일조', receipt: true },
        { date: '2026-01-25', amount: 10000, donor: '박재범', cat: '주일 헌금', receipt: true },
        { date: '2026-01-25', amount: 300000, donor: '양진숙', cat: '목적헌금', receipt: true },
        { date: '2026-01-25', amount: 2000, donor: '정은혜', cat: '주일 헌금', receipt: false },
        { date: '2026-01-25', amount: 20000, donor: '김민준', cat: '주일 헌금', receipt: false },
        { date: '2026-01-25', amount: 5000, donor: '김민솔', cat: '주일 헌금', receipt: false },
        { date: '2026-01-25', amount: 25000, donor: '무명', cat: '십일조', receipt: false },
        { date: '2026-01-25', amount: 10000, donor: '주정현', cat: '주일 헌금', receipt: false },
        { date: '2026-01-25', amount: 50000, donor: '성하은', cat: '감사헌금', receipt: false },
        { date: '2026-01-25', amount: 5000, donor: '정기윤', cat: '주일 헌금', receipt: false },
        { date: '2026-01-25', amount: 3000, donor: '이하닮', cat: '주일 헌금', receipt: false },
        { date: '2026-01-25', amount: 100000, donor: '최헌주,박혜정', cat: '감사헌금', receipt: false },
        { date: '2026-01-25', amount: 10000, donor: '김미정', cat: '주일 헌금', receipt: false },
        { date: '2026-01-25', amount: 20000, donor: '임금순,김진명', cat: '주일 헌금', receipt: true },
        { date: '2026-01-25', amount: 5000, donor: '송민', cat: '주일 헌금', receipt: false },
        { date: '2026-01-25', amount: 30000, donor: '무명', cat: '주일 헌금', receipt: false },
        { date: '2026-01-26', amount: 100000, donor: '황지일', cat: '십일조', receipt: true },
        { date: '2026-01-26', amount: 100000, donor: '무명', cat: '십일조', receipt: false },
        { date: '2026-01-26', amount: 75000, donor: '최성준', cat: '십일조', receipt: false },
        { date: '2026-01-26', amount: 369000, donor: '박재범', cat: '십일조', receipt: true },
        { date: '2026-01-27', amount: 1000000, donor: '창천교회', cat: '목적헌금', receipt: false },
        { date: '2026-01-31', amount: 100000, donor: '이근구, 김인옥', cat: '목적헌금', receipt: false },
        { date: '2026-02-01', amount: 10000, donor: '장지현', cat: '주일 헌금', receipt: false },
        { date: '2026-02-01', amount: 100000, donor: '한윤우(서종아가페)', cat: '절기헌금', receipt: false },
        { date: '2026-02-01', amount: 20000, donor: '임금순,김진명', cat: '주일 헌금', receipt: true },
        { date: '2026-02-01', amount: 10000, donor: '이영진', cat: '주일 헌금', receipt: false },
        { date: '2026-02-01', amount: 20000, donor: '최헌주,박혜정', cat: '주일 헌금', receipt: false },
        { date: '2026-02-01', amount: 30000, donor: '권태원', cat: '주일 헌금', receipt: true },
        { date: '2026-02-01', amount: 4000, donor: '송민', cat: '주일 헌금', receipt: false },
        { date: '2026-02-01', amount: 3000, donor: '이하닮', cat: '주일 헌금', receipt: false },
        { date: '2026-02-01', amount: 23000, donor: '무명', cat: '주일 헌금', receipt: false },
        { date: '2026-02-01', amount: 5000, donor: '정기윤', cat: '주일 헌금', receipt: false },
        { date: '2026-02-01', amount: 4000, donor: '황병주', cat: '주일 헌금', receipt: false },
        { date: '2026-02-01', amount: 100000, donor: '무명', cat: '십일조', receipt: false },
        { date: '2026-02-01', amount: 10000, donor: '박재범', cat: '주일 헌금', receipt: true },
        { date: '2026-02-01', amount: 5000, donor: '김민솔', cat: '주일 헌금', receipt: false },
        { date: '2026-02-01', amount: 25000, donor: '무명', cat: '십일조', receipt: false },
        { date: '2026-02-01', amount: 100000, donor: '김민준', cat: '감사헌금', receipt: true },
        { date: '2026-02-01', amount: 5000, donor: '권혁래', cat: '주일 헌금', receipt: false },
        { date: '2026-02-01', amount: 10000, donor: '주정현', cat: '주일 헌금', receipt: false },
        { date: '2026-02-01', amount: 5000, donor: '권지예', cat: '주일 헌금', receipt: false },
        { date: '2026-02-08', amount: 10000, donor: '장지현', cat: '주일 헌금', receipt: false },
        { date: '2026-02-08', amount: 5000, donor: '정기윤', cat: '주일 헌금', receipt: false },
        { date: '2026-02-08', amount: 4000, donor: '황병주', cat: '주일 헌금', receipt: false },
        { date: '2026-02-08', amount: 300000, donor: '양진숙', cat: '십일조', receipt: true },
        { date: '2026-02-08', amount: 200000, donor: '양진숙', cat: '목적헌금', receipt: true },
        { date: '2026-02-08', amount: 25000, donor: '무명', cat: '십일조', receipt: false },
        { date: '2026-02-08', amount: 10000, donor: '박재범', cat: '주일 헌금', receipt: true },
        { date: '2026-02-08', amount: 2000, donor: '정은혜', cat: '주일 헌금', receipt: false },
        { date: '2026-02-08', amount: 30000, donor: '김민준', cat: '주일 헌금', receipt: true },
        { date: '2026-02-08', amount: 3000, donor: '김민솔', cat: '주일 헌금', receipt: false },
        { date: '2026-02-08', amount: 5000, donor: '권혁래', cat: '주일 헌금', receipt: false },
        { date: '2026-02-08', amount: 10000, donor: '주정현', cat: '주일 헌금', receipt: false },
        { date: '2026-02-08', amount: 23000, donor: '무명', cat: '주일 헌금', receipt: false },
        { date: '2026-02-08', amount: 3000, donor: '이하닮', cat: '주일 헌금', receipt: false },
        { date: '2026-02-08', amount: 110000, donor: '권윤서', cat: '십일조', receipt: false },
        { date: '2026-02-08', amount: 20000, donor: '임금순,김진명', cat: '주일 헌금', receipt: false },
        { date: '2026-02-08', amount: 50000, donor: '최헌주,박혜정', cat: '감사헌금', receipt: false },
        { date: '2026-02-08', amount: 50000, donor: '지대웅', cat: '주일 헌금', receipt: false },
        { date: '2026-02-08', amount: 10000, donor: '이영진', cat: '주일 헌금', receipt: false },
        { date: '2026-02-08', amount: 100000, donor: '이영진,김미정', cat: '감사헌금', receipt: true },
        { date: '2026-02-09', amount: 5000000, donor: '정기윤', cat: '감사헌금', receipt: false },
        { date: '2026-02-12', amount: 220000, donor: '신정흠', cat: '십일조', receipt: true },
    ];

    console.log(`\n=== Inserting ${churchExpenses.length} church expenses ===`);
    for (const exp of churchExpenses) {
        const subCatId = expenseMap[exp.cat];
        if (!subCatId) {
            console.error(`Missing subcategory for expense: ${exp.cat}`);
            continue;
        }
        const res = await fetch(`${BASE_URL}/api/transactions`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                date: exp.date,
                amount: exp.amount.toString(),
                description: exp.memo ? `${exp.desc} - ${exp.memo}` : exp.desc,
                accountId: CHURCH.toString(),
                subCategoryId: subCatId.toString(),
            }),
        });
        if (!res.ok) console.error(`Failed: ${exp.desc}`, await res.text());
        else console.log(`  ✓ ${exp.date} ${exp.cat}: ${exp.amount} - ${exp.desc}`);
    }

    console.log(`\n=== Inserting ${churchIncome.length} church income entries ===`);
    for (const inc of churchIncome) {
        const subCatId = incomeMap[inc.cat];
        if (!subCatId) {
            console.error(`Missing subcategory for income: ${inc.cat}`);
            continue;
        }
        const res = await fetch(`${BASE_URL}/api/transactions`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                date: inc.date,
                amount: inc.amount.toString(),
                description: '',
                donorName: inc.donor,
                needsReceipt: inc.receipt,
                accountId: CHURCH.toString(),
                subCategoryId: subCatId.toString(),
            }),
        });
        if (!res.ok) console.error(`Failed: ${inc.donor} ${inc.cat}`, await res.text());
        else console.log(`  ✓ ${inc.date} ${inc.cat}: ${inc.amount} - ${inc.donor}`);
    }

    // ============ Save carryover as notes ============
    console.log('\n=== Setting carryover amounts (이월금) ===');
    // Church carryover: 3,888,332
    // Chaplaincy carryover: 11,820,243
    // These are for month=2 (February, which is 1/15~2/14)

    const noteRes1 = await fetch(`${BASE_URL}/api/notes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            year: 2026,
            month: 2,
            type: 'church',
            income: 3888332,
            expense: 0,
            content: '전월 이월금 (교회)',
        }),
    });
    console.log('Church carryover:', noteRes1.ok ? '✓' : '✗');

    const noteRes2 = await fetch(`${BASE_URL}/api/notes`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            year: 2026,
            month: 2,
            type: 'chaplaincy',
            income: 11820243,
            expense: 0,
            content: '전월 이월금 (교목실)',
        }),
    });
    console.log('Chaplaincy carryover:', noteRes2.ok ? '✓' : '✗');

    console.log('\n=== DONE! ===');
    console.log(`Inserted: ${churchExpenses.length} expenses + ${churchIncome.length} income = ${churchExpenses.length + churchIncome.length} total`);
    console.log('Carryover: 교회 3,888,332원 / 교목실 11,820,243원');
}

main().catch(console.error);
