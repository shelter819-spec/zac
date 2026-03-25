// Full year import script: March 2025 - February 2026
// Uses summary-level data from Google Sheets (one entry per subcategory per month)
// February 2026 data will be re-imported from the detail sheet separately
const BASE_URL = 'http://localhost:3000';

// Helper to parse amounts
function p(s) { return typeof s === 'number' ? s : parseInt(String(s).replace(/,/g, '')) || 0; }

// Each month's data from the summary sheets
// Format: { month: 'YYYY-MM-DD' (mid-month date), church/chaplaincy expense/income by subcategory }
const MONTHS = [
    // ========== 3월 (2/14~3/14) ==========
    {
        label: '3월', midDate: '2025-02-28',
        churchExpense: {
            '예배 준비': 224380, '찬양팀 사례': 600000,
            '식사 준비': 204460, '경조비': 475900,
            '교회 사역': 5309340, '운영': 1893650, '목회활동': 100000,
        },
        chaplaincyExpense: {
            '예배 준비': 30000, '식사 준비': 419270, '교회 사역': 54000,
            '운영': 341820, '목회활동': 530000,
        },
        churchIncome: {
            '주일 헌금': 498000, '십일조': 1653398, '감사헌금': 870000, '목적헌금': 200000, '이자': 5220,
        },
        chaplaincyIncome: { '이자': 197552 },
    },
    // ========== 4월 (3/15~4/14) ==========
    {
        label: '4월', midDate: '2025-03-28',
        churchExpense: {
            '예배 준비': 600000, '찬양팀 사례': 750000, '외부강사 사례': 800000,
            '운영': 150000, '목회활동': 100000,
        },
        chaplaincyExpense: {
            '예배 준비': 14500, '식사 준비': 34860, '목회활동': 120000,
        },
        churchIncome: {
            '주일 헌금': 922000, '십일조': 2092588, '감사헌금': 1108000, '목적헌금': 1031000, '이자': 402,
        },
        chaplaincyIncome: {},
    },
    // ========== 5월 (4/15~5/16) ==========
    {
        label: '5월', midDate: '2025-04-28',
        churchExpense: {
            '학교회입': 10420428, '예배 준비': 600000, '찬양팀 사례': 750000, '외부강사 사례': 100000,
            '운영': 200000, '목회활동': 100000,
        },
        chaplaincyExpense: {
            '예배 준비': 14800, '캠퍼스 선교': 240450, '국내 선교': 5000,
            '식사 준비': 391670, '경조비': 109300, '수련회': 73000,
            '운영': 42220, '목회활동': 499300,
        },
        churchIncome: {
            '주일 헌금': 719261, '십일조': 1745000, '감사헌금': 510000,
            '목적헌금': 12135000, '절기헌금': 901000, '이자': 744,
        },
        chaplaincyIncome: {},
    },
    // ========== 6월 (5/17~6/14) ==========
    {
        label: '6월', midDate: '2025-05-28',
        churchExpense: {
            '찬양팀 사례': 450000, '국내 선교': 100000,
            '경조비': 1300000, '운영': 200000, '목회활동': 100000,
        },
        chaplaincyExpense: {
            '예배 준비': 891030, '찬양팀 사례': 300000, '캠퍼스 선교': 597310,
            '식사 준비': 545390, '경조비': 362000, '수련회': 49000,
            '교회 사역': 623960, '운영': 154580, '목회활동': 137500,
        },
        churchIncome: {
            '주일 헌금': 771000, '십일조': 1834778, '감사헌금': 688000,
            '목적헌금': 1100000, '이자': 764,
        },
        chaplaincyIncome: { '회입': 10420428 },
    },
    // ========== 7월 (6/15~7/14) ==========
    {
        label: '7월', midDate: '2025-06-28',
        churchExpense: {
            '학교회입': 12933778, '예배 준비': 583000, '찬양팀 사례': 450000,
            '국내 선교': 100000, '수련회': 366260, '운영': 211000,
            '목회활동': 158700, '대외협력': 137000, '유지보수비': 0,
            '복리후생': 600000,
        },
        chaplaincyExpense: {
            '예배 준비': 1077000, '찬양팀 사례': 300000, '식사 준비': 167290,
            '경조비': 174600, '수련회': 1771000, '운영': 557720,
            '목회활동': 437500, '대외협력': 52800, '유지보수비': 1045000,
        },
        churchIncome: {
            '주일 헌금': 750000, '십일조': 2599000, '감사헌금': 1050000,
            '목적헌금': 2101016, '이자': 18592,
        },
        chaplaincyIncome: {},
    },
    // ========== 8월 (7/15~8/14) ==========
    {
        label: '8월', midDate: '2025-07-28',
        churchExpense: {
            '학교회입': 1706000, '찬양팀 사례': 450000, '국내 선교': 100000,
            '교회 사역': 40000, '운영': 526900, '목회활동': 195540,
            '대외협력': 300000, '유지보수비': 459000, '복리후생': 600000,
        },
        chaplaincyExpense: {
            '찬양팀 사례': 300000, '국내 선교': 215220, '식사 준비': 184200,
            '경조비': 202500, '수련회': 2153530, '운영': 300570,
            '목회활동': 254140, '대외협력': 269000, '유지보수비': 2286900,
        },
        churchIncome: {
            '주일 헌금': 865000, '십일조': 1891000, '감사헌금': 3541232,
            '목적헌금': 1050000, '이자': 11316,
        },
        chaplaincyIncome: { '목적헌금': 1700000, '회입': 4639778 },
    },
    // ========== 9월 (8/15~9/14) ==========
    {
        label: '9월', midDate: '2025-08-28',
        churchExpense: {
            '예배 준비': 150000, '찬양팀 사례': 450000, '외부강사 사례': 750000,
            '캠퍼스 선교': 1489433, '국내 선교': 100000,
            '교회 사역': 186380, '운영': 34000, '목회활동': 100000,
        },
        chaplaincyExpense: {
            '예배 준비': 573500, '찬양팀 사례': 300000, '국내 선교': 90000,
            '식사 준비': 768290, '경조비': 182120, '교회 사역': 122100,
            '운영': 139530, '목회활동': 113000, '유지보수비': 91700, '복리후생': 21900,
        },
        churchIncome: {
            '주일 헌금': 666000, '십일조': 2610000, '감사헌금': 920000,
            '목적헌금': 1960000, '이자': 7264,
        },
        chaplaincyIncome: {},
    },
    // ========== 10월 (9/15~10/14) ==========
    {
        label: '10월', midDate: '2025-09-28',
        churchExpense: {
            '학교회입': 2745000, '찬양팀 사례': 600000, '외부강사 사례': 250000,
            '국내 선교': 100000, '식사 준비': 236500, '교회 사역': 350000,
            '운영': 4058000, '목회활동': 100000, '복리후생': 400000,
        },
        chaplaincyExpense: {
            '예배 준비': 117920, '찬양팀 사례': 150000, '캠퍼스 선교': 692180,
            '식사 준비': 158030, '경조비': 297900, '교회 사역': 616440,
            '운영': 1019420, '목회활동': 199500, '유지보수비': 145990,
        },
        churchIncome: {
            '주일 헌금': 880000, '십일조': 2335000, '감사헌금': 350000,
            '목적헌금': 1660000, '이자': 11262,
        },
        chaplaincyIncome: { '회입': 2745000 },
    },
    // ========== 11월 (10/15~11/14) ==========
    {
        label: '11월', midDate: '2025-10-28',
        churchExpense: {
            '학교회입': 7498000, '찬양팀 사례': 600000,
            '캠퍼스 선교': 280500, '국내 선교': 736800, '교회 사역': 690000,
            '운영': 58500, '목회활동': 100000,
        },
        chaplaincyExpense: {
            '찬양팀 사례': 150000, '캠퍼스 선교': 724060,
            '식사 준비': 473480, '교회 사역': 149000, '운영': 464110,
            '목회활동': 160900,
        },
        churchIncome: {
            '주일 헌금': 755000, '십일조': 2267086, '감사헌금': 1700000,
            '목적헌금': 5264505, '절기헌금': 50000, '이자': 3132,
        },
        chaplaincyIncome: { '회입': 2715000 },
    },
    // ========== 12월 (11/15~12/14) ==========
    {
        label: '12월', midDate: '2025-11-28',
        churchExpense: {
            '학교회입': 3968000, '찬양팀 사례': 600000, '외부강사 사례': 1100000,
            '캠퍼스 선교': 3154140, '국내 선교': 100000, '교회 사역': 830500,
            '운영': 562500, '목회활동': 336000,
        },
        chaplaincyExpense: {
            '예배 준비': 281910, '찬양팀 사례': 150000, '캠퍼스 선교': 575720,
            '식사 준비': 129850, '교회 사역': 883490, '운영': 67290,
            '목회활동': 218200,
        },
        churchIncome: {
            '주일 헌금': 1251000, '십일조': 2268000, '감사헌금': 785000,
            '목적헌금': 4572800, '절기헌금': 2010000, '이자': 6918,
        },
        chaplaincyIncome: { '회입': 4783000 },
    },
    // ========== 1월 (12/15~01/14) ==========
    {
        label: '1월', midDate: '2025-12-28',
        churchExpense: {
            '학교회입': 4502000, '찬양팀 사례': 600000, '외부강사 사례': 500000,
            '캠퍼스 선교': 280000, '국내 선교': 100000, '식사 준비': 14400,
            '경조비': 500000, '수련회': 705970, '교회 사역': 899200,
            '운영': 4353500, '목회활동': 145000, '유지보수비': 60000,
        },
        chaplaincyExpense: {
            '예배 준비': 260950, '찬양팀 사례': 150000,
            '캠퍼스 선교': 2126910, '식사 준비': 602690,
            '교회 사역': 1775700, '운영': 493390, '목회활동': 242500, '유지보수비': 63900,
        },
        churchIncome: {
            '주일 헌금': 1087300, '십일조': 2107000, '감사헌금': 460000,
            '목적헌금': 2684000, '절기헌금': 2308000, '이자': 13286,
        },
        chaplaincyIncome: { '회입': 3968000 },
    },
];

async function main() {
    console.log('=== FULL YEAR IMPORT ===');
    console.log('Period: March 2025 - February 2026\n');

    // Step 1: Delete ALL existing transactions
    console.log('Step 1: Deleting all existing transactions...');
    const months = ['2025-02', '2025-03', '2025-04', '2025-05', '2025-06', '2025-07', '2025-08', '2025-09', '2025-10', '2025-11', '2025-12', '2026-01', '2026-02', '2026-03'];
    const allIds = new Set();
    for (const m of months) {
        const r = await fetch(`${BASE_URL}/api/transactions?month=${m}`);
        const txs = await r.json();
        if (Array.isArray(txs)) txs.forEach(t => allIds.add(t.id));
    }
    console.log(`Found ${allIds.size} transactions to delete`);
    for (const id of allIds) {
        await fetch(`${BASE_URL}/api/transactions/${id}`, { method: 'DELETE' });
    }
    console.log('All transactions deleted.\n');

    // Step 2: Get categories/subcategories
    const catRes = await fetch(`${BASE_URL}/api/categories`);
    const categories = await catRes.json();
    const subCatMap = {};
    for (const cat of categories) {
        for (const sub of cat.subCategories) {
            const key = `${cat.type}:${sub.name}`;
            subCatMap[key] = sub.id;
        }
    }

    // Map for expense subcategories
    const expMap = {
        '학교회입': subCatMap['expense:학교회입'],
        '예배 준비': subCatMap['expense:예배 준비'],
        '찬양팀 사례': subCatMap['expense:찬양팀 사례'],
        '외부강사 사례': subCatMap['expense:외부강사 사례'],
        '캠퍼스 선교': subCatMap['expense:캠퍼스 선교'],
        '국내 선교': subCatMap['expense:국내 선교'],
        '해외 선교': subCatMap['expense:해외 선교'],
        '식사 준비': subCatMap['expense:식사 준비'],
        '경조비': subCatMap['expense:경조비'],
        '수련회': subCatMap['expense:수련회'],
        '교회 사역': subCatMap['expense:교회 사역'],
        '교내 사역': subCatMap['expense:교회 사역'], // alias
        '구제 사역': subCatMap['expense:구제 사역'],
        '운영': subCatMap['expense:운영'],
        '목회활동': subCatMap['expense:목회활동'],
        '대외협력': subCatMap['expense:대외협력'],
        '유지보수비': subCatMap['expense:유지보수비'],
        '유지보수': subCatMap['expense:유지보수비'],
        '복리후생': subCatMap['expense:복리후생'],
    };

    // Map for income subcategories
    const incMap = {
        '주일 헌금': subCatMap['income:주일 헌금'],
        '십일조': subCatMap['income:십일조'],
        '감사헌금': subCatMap['income:감사헌금'],
        '목적헌금': subCatMap['income:목적헌금'],
        '절기헌금': subCatMap['income:절기헌금'],
        '건축헌금': subCatMap['income:건축헌금'],
        '이자': subCatMap['income:이자'],
        '회입': subCatMap['income:회입'],
    };

    console.log('Expense map:', JSON.stringify(expMap));
    console.log('Income map:', JSON.stringify(incMap));

    const CHURCH = 1;
    const CHAPLAINCY = 2;
    let totalCreated = 0;

    // Step 3: Import all months (March-January, February will be imported separately with detail)
    for (const m of MONTHS) {
        console.log(`\n--- ${m.label} (${m.midDate}) ---`);

        // Church Expenses
        for (const [cat, amount] of Object.entries(m.churchExpense)) {
            if (amount === 0) continue;
            const subId = expMap[cat];
            if (!subId) { console.error(`  ✗ Missing expense subcat: ${cat}`); continue; }
            await fetch(`${BASE_URL}/api/transactions`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    date: m.midDate, amount: String(amount),
                    description: `${m.label} ${cat}`,
                    accountId: String(CHURCH), subCategoryId: String(subId),
                }),
            });
            console.log(`  ✓ 교회 지출: ${cat} = ${amount.toLocaleString()}`);
            totalCreated++;
        }

        // Chaplaincy Expenses
        for (const [cat, amount] of Object.entries(m.chaplaincyExpense)) {
            if (amount === 0) continue;
            const subId = expMap[cat];
            if (!subId) { console.error(`  ✗ Missing expense subcat: ${cat}`); continue; }
            await fetch(`${BASE_URL}/api/transactions`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    date: m.midDate, amount: String(amount),
                    description: `${m.label} ${cat}`,
                    accountId: String(CHAPLAINCY), subCategoryId: String(subId),
                }),
            });
            console.log(`  ✓ 교목실 지출: ${cat} = ${amount.toLocaleString()}`);
            totalCreated++;
        }

        // Church Income
        for (const [cat, amount] of Object.entries(m.churchIncome)) {
            if (amount === 0) continue;
            const subId = incMap[cat];
            if (!subId) { console.error(`  ✗ Missing income subcat: ${cat}`); continue; }
            await fetch(`${BASE_URL}/api/transactions`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    date: m.midDate, amount: String(amount),
                    description: `${m.label} ${cat}`,
                    donorName: '', needsReceipt: false,
                    accountId: String(CHURCH), subCategoryId: String(subId),
                }),
            });
            console.log(`  ✓ 교회 수입: ${cat} = ${amount.toLocaleString()}`);
            totalCreated++;
        }

        // Chaplaincy Income
        for (const [cat, amount] of Object.entries(m.chaplaincyIncome)) {
            if (amount === 0) continue;
            const subId = incMap[cat];
            if (!subId) { console.error(`  ✗ Missing income subcat: ${cat}`); continue; }
            await fetch(`${BASE_URL}/api/transactions`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    date: m.midDate, amount: String(amount),
                    description: `${m.label} ${cat}`,
                    donorName: '', needsReceipt: false,
                    accountId: String(CHAPLAINCY), subCategoryId: String(subId),
                }),
            });
            console.log(`  ✓ 교목실 수입: ${cat} = ${amount.toLocaleString()}`);
            totalCreated++;
        }
    }

    // Step 4: Now import February detail data (교회)
    console.log('\n--- 2월 교회 상세 데이터 입력 ---');
    const febChurchExpenses = [
        { date: '2026-01-15', amount: 4000, desc: '우정사업본부(우체국)', cat: '운영' },
        { date: '2026-01-20', amount: 148000, desc: "영화'부흥' 식사", cat: '복리후생' },
        { date: '2026-01-22', amount: 57000, desc: '회입', cat: '학교회입', memo: '정은혜' },
        { date: '2026-01-25', amount: 750000, desc: '찬양팀사례', cat: '찬양팀 사례' },
        { date: '2026-01-25', amount: 100000, desc: '엠포레 국내선교', cat: '국내 선교' },
        { date: '2026-01-26', amount: 49500, desc: 'SK텔레캅', cat: '운영' },
        { date: '2026-01-28', amount: 1240000, desc: '새학기 브로셔 디자인비', cat: '캠퍼스 선교' },
        { date: '2026-01-28', amount: 80000, desc: '다솜관 근로', cat: '운영' },
        { date: '2026-01-31', amount: 240000, desc: '헌신자 선물', cat: '교회 사역' },
        { date: '2026-02-01', amount: 100000, desc: '사역지원금', cat: '복리후생' },
        { date: '2026-02-01', amount: 100000, desc: '목회활동비', cat: '목회활동' },
        { date: '2026-02-03', amount: 100000, desc: '스티커 디자인', cat: '캠퍼스 선교' },
        { date: '2026-02-04', amount: 45080, desc: '스티커 인쇄', cat: '캠퍼스 선교' },
        { date: '2026-02-06', amount: 65000, desc: '교회 비닐봉투', cat: '캠퍼스 선교' },
        { date: '2026-02-07', amount: 4000, desc: '기독신물 월간 구독료', cat: '운영' },
        { date: '2026-02-09', amount: 37000, desc: '나영전시 꽃다발', cat: '캠퍼스 선교' },
        { date: '2026-02-09', amount: 46000, desc: '목회활동비', cat: '목회활동' },
        { date: '2026-02-10', amount: 15600, desc: '장현빈 병문안', cat: '캠퍼스 선교' },
        { date: '2026-02-10', amount: 3450000, desc: '1월 회입', cat: '학교회입' },
        { date: '2026-02-10', amount: 300000, desc: '외국인사역 지원', cat: '캠퍼스 선교' },
        { date: '2026-02-10', amount: 6410, desc: '자모실 데코', cat: '유지보수비' },
        { date: '2026-02-10', amount: 129180, desc: '명절선물', cat: '경조비' },
        { date: '2026-02-10', amount: 260350, desc: '아크릴판 구매', cat: '캠퍼스 선교' },
        { date: '2026-02-11', amount: 156750, desc: '현수막 디자인', cat: '캠퍼스 선교' },
        { date: '2026-02-11', amount: 17200, desc: '교회 입간판 배너', cat: '캠퍼스 선교' },
        { date: '2026-02-12', amount: 4000, desc: '후원자 택배배송', cat: '대외협력' },
        { date: '2026-02-13', amount: 47400, desc: '무슬림 기도책자', cat: '교회 사역' },
        { date: '2026-02-13', amount: 500000, desc: '영상제작 잔금', cat: '캠퍼스 선교' },
        { date: '2026-02-13', amount: 45580, desc: '외국인사역 배너', cat: '캠퍼스 선교' },
    ];
    for (const exp of febChurchExpenses) {
        const subId = expMap[exp.cat];
        if (!subId) { console.error(`  ✗ Missing: ${exp.cat}`); continue; }
        await fetch(`${BASE_URL}/api/transactions`, {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                date: exp.date, amount: String(exp.amount),
                description: exp.memo ? `${exp.desc} - ${exp.memo}` : exp.desc,
                accountId: String(CHURCH), subCategoryId: String(subId),
            }),
        });
        totalCreated++;
    }
    console.log(`  ✓ 교회 지출 ${febChurchExpenses.length}건`);

    // Feb church income (detail)
    const febChurchIncome = [
        { date: '2026-01-15', amount: 100000, donor: '이효순', cat: '목적헌금' },
        { date: '2026-01-18', amount: 4000, donor: '황병주', cat: '주일 헌금' },
        { date: '2026-01-18', amount: 100000, donor: '이영진', cat: '십일조' },
        { date: '2026-01-18', amount: 10000, donor: '이영진', cat: '주일 헌금' },
        { date: '2026-01-18', amount: 10000, donor: '주정현', cat: '주일 헌금' },
        { date: '2026-01-18', amount: 5000, donor: '정기윤', cat: '주일 헌금' },
        { date: '2026-01-18', amount: 300000, donor: '권태원', cat: '목적헌금', receipt: true },
        { date: '2026-01-18', amount: 5000, donor: '장지현', cat: '주일 헌금' },
        { date: '2026-01-18', amount: 50000, donor: '지대웅', cat: '주일 헌금' },
        { date: '2026-01-18', amount: 10000, donor: '박재범', cat: '주일 헌금', receipt: true },
        { date: '2026-01-18', amount: 20000, donor: '임금순,김진명', cat: '주일 헌금', receipt: true },
        { date: '2026-01-18', amount: 3000, donor: '이하닮', cat: '주일 헌금' },
        { date: '2026-01-18', amount: 14000, donor: '무명', cat: '주일 헌금' },
        { date: '2026-01-20', amount: 300, donor: '캐시백', cat: '이자' },
        { date: '2026-01-22', amount: 830000, donor: '신정흠', cat: '십일조', receipt: true },
        { date: '2026-01-23', amount: 220000, donor: '정기윤', cat: '십일조', receipt: true },
        { date: '2026-01-23', amount: 100000, donor: '창천지경숙', cat: '목적헌금' },
        { date: '2026-01-24', amount: 5492, donor: '이자', cat: '이자' },
        { date: '2026-01-25', amount: 200000, donor: '장지현', cat: '십일조', receipt: true },
        { date: '2026-01-25', amount: 4000, donor: '황병주', cat: '주일 헌금' },
        { date: '2026-01-25', amount: 300000, donor: '이영진', cat: '십일조', receipt: true },
        { date: '2026-01-25', amount: 10000, donor: '박재범', cat: '주일 헌금', receipt: true },
        { date: '2026-01-25', amount: 300000, donor: '양진숙', cat: '목적헌금', receipt: true },
        { date: '2026-01-25', amount: 2000, donor: '정은혜', cat: '주일 헌금' },
        { date: '2026-01-25', amount: 20000, donor: '김민준', cat: '주일 헌금' },
        { date: '2026-01-25', amount: 5000, donor: '김민솔', cat: '주일 헌금' },
        { date: '2026-01-25', amount: 25000, donor: '무명', cat: '십일조' },
        { date: '2026-01-25', amount: 10000, donor: '주정현', cat: '주일 헌금' },
        { date: '2026-01-25', amount: 50000, donor: '성하은', cat: '감사헌금' },
        { date: '2026-01-25', amount: 5000, donor: '정기윤', cat: '주일 헌금' },
        { date: '2026-01-25', amount: 3000, donor: '이하닮', cat: '주일 헌금' },
        { date: '2026-01-25', amount: 100000, donor: '최헌주,박혜정', cat: '감사헌금' },
        { date: '2026-01-25', amount: 10000, donor: '김미정', cat: '주일 헌금' },
        { date: '2026-01-25', amount: 20000, donor: '임금순,김진명', cat: '주일 헌금', receipt: true },
        { date: '2026-01-25', amount: 5000, donor: '송민', cat: '주일 헌금' },
        { date: '2026-01-25', amount: 30000, donor: '무명', cat: '주일 헌금' },
        { date: '2026-01-26', amount: 100000, donor: '황지일', cat: '십일조', receipt: true },
        { date: '2026-01-26', amount: 100000, donor: '무명', cat: '십일조' },
        { date: '2026-01-26', amount: 75000, donor: '최성준', cat: '십일조' },
        { date: '2026-01-26', amount: 369000, donor: '박재범', cat: '십일조', receipt: true },
        { date: '2026-01-27', amount: 1000000, donor: '창천교회', cat: '목적헌금' },
        { date: '2026-01-31', amount: 100000, donor: '이근구, 김인옥', cat: '목적헌금' },
        { date: '2026-02-01', amount: 10000, donor: '장지현', cat: '주일 헌금' },
        { date: '2026-02-01', amount: 100000, donor: '한윤우(서종아가페)', cat: '절기헌금' },
        { date: '2026-02-01', amount: 20000, donor: '임금순,김진명', cat: '주일 헌금', receipt: true },
        { date: '2026-02-01', amount: 10000, donor: '이영진', cat: '주일 헌금' },
        { date: '2026-02-01', amount: 20000, donor: '최헌주,박혜정', cat: '주일 헌금' },
        { date: '2026-02-01', amount: 30000, donor: '권태원', cat: '주일 헌금', receipt: true },
        { date: '2026-02-01', amount: 4000, donor: '송민', cat: '주일 헌금' },
        { date: '2026-02-01', amount: 3000, donor: '이하닮', cat: '주일 헌금' },
        { date: '2026-02-01', amount: 23000, donor: '무명', cat: '주일 헌금' },
        { date: '2026-02-01', amount: 5000, donor: '정기윤', cat: '주일 헌금' },
        { date: '2026-02-01', amount: 4000, donor: '황병주', cat: '주일 헌금' },
        { date: '2026-02-01', amount: 100000, donor: '무명', cat: '십일조' },
        { date: '2026-02-01', amount: 10000, donor: '박재범', cat: '주일 헌금', receipt: true },
        { date: '2026-02-01', amount: 5000, donor: '김민솔', cat: '주일 헌금' },
        { date: '2026-02-01', amount: 25000, donor: '무명', cat: '십일조' },
        { date: '2026-02-01', amount: 100000, donor: '김민준', cat: '감사헌금', receipt: true },
        { date: '2026-02-01', amount: 5000, donor: '권혁래', cat: '주일 헌금' },
        { date: '2026-02-01', amount: 10000, donor: '주정현', cat: '주일 헌금' },
        { date: '2026-02-01', amount: 5000, donor: '권지예', cat: '주일 헌금' },
        { date: '2026-02-08', amount: 10000, donor: '장지현', cat: '주일 헌금' },
        { date: '2026-02-08', amount: 5000, donor: '정기윤', cat: '주일 헌금' },
        { date: '2026-02-08', amount: 4000, donor: '황병주', cat: '주일 헌금' },
        { date: '2026-02-08', amount: 300000, donor: '양진숙', cat: '십일조', receipt: true },
        { date: '2026-02-08', amount: 200000, donor: '양진숙', cat: '목적헌금', receipt: true },
        { date: '2026-02-08', amount: 25000, donor: '무명', cat: '십일조' },
        { date: '2026-02-08', amount: 10000, donor: '박재범', cat: '주일 헌금', receipt: true },
        { date: '2026-02-08', amount: 2000, donor: '정은혜', cat: '주일 헌금' },
        { date: '2026-02-08', amount: 30000, donor: '김민준', cat: '주일 헌금', receipt: true },
        { date: '2026-02-08', amount: 3000, donor: '김민솔', cat: '주일 헌금' },
        { date: '2026-02-08', amount: 5000, donor: '권혁래', cat: '주일 헌금' },
        { date: '2026-02-08', amount: 10000, donor: '주정현', cat: '주일 헌금' },
        { date: '2026-02-08', amount: 23000, donor: '무명', cat: '주일 헌금' },
        { date: '2026-02-08', amount: 3000, donor: '이하닮', cat: '주일 헌금' },
        { date: '2026-02-08', amount: 110000, donor: '권윤서', cat: '십일조' },
        { date: '2026-02-08', amount: 20000, donor: '임금순,김진명', cat: '주일 헌금' },
        { date: '2026-02-08', amount: 50000, donor: '최헌주,박혜정', cat: '감사헌금' },
        { date: '2026-02-08', amount: 50000, donor: '지대웅', cat: '주일 헌금' },
        { date: '2026-02-08', amount: 10000, donor: '이영진', cat: '주일 헌금' },
        { date: '2026-02-08', amount: 100000, donor: '이영진,김미정', cat: '감사헌금', receipt: true },
        { date: '2026-02-09', amount: 5000000, donor: '정기윤', cat: '감사헌금' },
        { date: '2026-02-12', amount: 220000, donor: '신정흠', cat: '십일조', receipt: true },
    ];
    for (const inc of febChurchIncome) {
        const subId = incMap[inc.cat];
        if (!subId) { console.error(`  ✗ Missing: ${inc.cat}`); continue; }
        await fetch(`${BASE_URL}/api/transactions`, {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                date: inc.date, amount: String(inc.amount),
                description: '', donorName: inc.donor,
                needsReceipt: inc.receipt || false,
                accountId: String(CHURCH), subCategoryId: String(subId),
            }),
        });
        totalCreated++;
    }
    console.log(`  ✓ 교회 수입 ${febChurchIncome.length}건`);

    // Feb chaplaincy data
    const febChaplExpenses = [
        { date: '2026-02-05', amount: 90810, desc: '캠퍼스 사역비', cat: '캠퍼스 선교' },
        { date: '2026-02-05', amount: 543880, desc: '식사준비비', cat: '식사 준비' },
        { date: '2026-02-05', amount: 962940, desc: '겨울 수련', cat: '수련회' },
        { date: '2026-02-05', amount: 126600, desc: '후원자 관리및 외부 식사', cat: '교회 사역' },
        { date: '2026-02-05', amount: 120700, desc: '아기의자 구입', cat: '운영' },
        { date: '2026-02-05', amount: 82900, desc: '손님용 간식', cat: '복리후생' },
        { date: '2026-02-05', amount: 195200, desc: '성도방문, 외부 간식', cat: '대외협력' },
        { date: '2026-02-05', amount: 19500, desc: '강대상 양초', cat: '예배 준비' },
        { date: '2026-02-05', amount: 113930, desc: '식사준비비', cat: '식사 준비' },
        { date: '2026-02-05', amount: 21400, desc: '수련회 준비비', cat: '수련회' },
        { date: '2026-02-05', amount: 86780, desc: '냅킨, 핸드타월', cat: '운영' },
        { date: '2026-02-05', amount: 176780, desc: '교목실 워크샵, 심방', cat: '대외협력' },
        { date: '2026-02-05', amount: 122530, desc: '말씀카드, 성탄준비', cat: '예배 준비' },
        { date: '2026-02-05', amount: 51000, desc: '주유비', cat: '목회활동' },
    ];
    for (const exp of febChaplExpenses) {
        const subId = expMap[exp.cat];
        if (!subId) { console.error(`  ✗ Missing: ${exp.cat}`); continue; }
        await fetch(`${BASE_URL}/api/transactions`, {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                date: exp.date, amount: String(exp.amount),
                description: exp.desc,
                accountId: String(CHAPLAINCY), subCategoryId: String(subId),
            }),
        });
        totalCreated++;
    }
    const febChaplIncome = [
        { date: '2026-01-23', amount: 4502000, donor: '회입', cat: '회입' },
        { date: '2026-02-11', amount: 57000, donor: '회입', cat: '회입' },
    ];
    for (const inc of febChaplIncome) {
        const subId = incMap[inc.cat];
        await fetch(`${BASE_URL}/api/transactions`, {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                date: inc.date, amount: String(inc.amount),
                description: '', donorName: inc.donor, needsReceipt: false,
                accountId: String(CHAPLAINCY), subCategoryId: String(subId),
            }),
        });
        totalCreated++;
    }
    console.log(`  ✓ 교목실 지출 ${febChaplExpenses.length}건 + 수입 ${febChaplIncome.length}건`);

    // Step 5: Set carryover for March (from the 3월 sheet)
    console.log('\n=== Setting carryover (3월 이월금) ===');
    // 3월 = fiscal month 3, which maps to year 2025
    const carryoverMonths = [
        { year: 2025, month: 3 }, // March carryover from the original start
    ];
    for (const cm of carryoverMonths) {
        await fetch(`${BASE_URL}/api/notes`, {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                year: cm.year, month: cm.month, type: 'church',
                income: 11418427, expense: 0, content: '전월 이월금 (교회)',
            }),
        });
        await fetch(`${BASE_URL}/api/notes`, {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                year: cm.year, month: cm.month, type: 'chaplaincy',
                income: 14924985, expense: 0, content: '전월 이월금 (교목실)',
            }),
        });
    }
    console.log('  ✓ 교회 이월금: 11,418,427원');
    console.log('  ✓ 교목실 이월금: 14,924,985원');

    console.log(`\n=== IMPORT COMPLETE ===`);
    console.log(`Total transactions created: ${totalCreated}`);
}

main().catch(console.error);
