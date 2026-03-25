// Import budget data from Google Sheets (September 2025 budget)
// Budget is for fiscal year 2025 (2025/2/15 ~ 2026/2/14)
// Church (accountId=1) and Chaplaincy (accountId=2) budgets are separate
const BASE_URL = 'http://localhost:3000';

async function main() {
    console.log('=== BUDGET IMPORT ===');

    // Get subcategory mapping
    const catRes = await fetch(`${BASE_URL}/api/categories`);
    const categories = await catRes.json();
    const subCatMap = {};
    for (const cat of categories) {
        for (const sub of cat.subCategories) {
            subCatMap[`${cat.type}:${sub.name}`] = sub.id;
        }
    }

    const CHURCH = 1;
    const CHAPLAINCY = 2;
    const year = 2025;

    // Budget data from 9월 예산잔액 sheet
    // Format: { subCat, church, chaplaincy }
    const budgetData = [
        // 예배
        { subCat: 'expense:예배 준비', church: 1000000, chaplaincy: 500000 },
        { subCat: 'expense:찬양팀 사례', church: 3900000, chaplaincy: 1100000 },
        { subCat: 'expense:외부강사 사례', church: 1000000, chaplaincy: 0 },
        // 선교
        { subCat: 'expense:캠퍼스 선교', church: 4000000, chaplaincy: 1000000 },
        { subCat: 'expense:국내 선교', church: 600000, chaplaincy: 300000 },
        { subCat: 'expense:해외 선교', church: 300000, chaplaincy: 0 },
        // 친교
        { subCat: 'expense:식사 준비', church: 300000, chaplaincy: 1500000 },
        { subCat: 'expense:경조비', church: 500000, chaplaincy: 500000 },
        // 사역
        { subCat: 'expense:수련회', church: 300000, chaplaincy: 2000000 },
        { subCat: 'expense:교회 사역', church: 500000, chaplaincy: 500000 },
        // 행정
        { subCat: 'expense:운영', church: 1500000, chaplaincy: 1500000 },
        { subCat: 'expense:목회활동', church: 800000, chaplaincy: 2000000 },
        { subCat: 'expense:대외협력', church: 500000, chaplaincy: 500000 },
        { subCat: 'expense:유지보수비', church: 1200000, chaplaincy: 900000 },
        { subCat: 'expense:복리후생', church: 500000, chaplaincy: 0 },
    ];

    const items = [];
    let churchTotal = 0, chaplaincyTotal = 0;

    for (const b of budgetData) {
        const subId = subCatMap[b.subCat];
        if (!subId) {
            console.error(`Missing subcategory: ${b.subCat}`);
            continue;
        }
        if (b.church > 0) {
            items.push({ subCategoryId: subId, accountId: CHURCH, amount: b.church });
            churchTotal += b.church;
        }
        if (b.chaplaincy > 0) {
            items.push({ subCategoryId: subId, accountId: CHAPLAINCY, amount: b.chaplaincy });
            chaplaincyTotal += b.chaplaincy;
        }
    }

    console.log(`Church budget: ${churchTotal.toLocaleString()}원`);
    console.log(`Chaplaincy budget: ${chaplaincyTotal.toLocaleString()}원`);
    console.log(`Total: ${(churchTotal + chaplaincyTotal).toLocaleString()}원`);
    console.log(`Items to save: ${items.length}`);

    const res = await fetch(`${BASE_URL}/api/budget`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ year, items }),
    });

    if (res.ok) {
        const result = await res.json();
        console.log(`✓ ${result.count} budget items saved for year ${year}`);
    } else {
        console.error('Failed:', await res.text());
    }
}

main().catch(console.error);
