// Script to import 교목실 (Chaplaincy) data
// Run with: node scripts/import-chaplaincy.js

const BASE_URL = 'http://localhost:3000';

async function main() {
    // Get categories for mapping
    const catRes = await fetch(`${BASE_URL}/api/categories`);
    const categories = await catRes.json();

    const subCatMap = {};
    for (const cat of categories) {
        for (const sub of cat.subCategories) {
            subCatMap[`${cat.type}:${sub.name}`] = sub.id;
            if (!subCatMap[sub.name]) subCatMap[sub.name] = sub.id;
        }
    }

    const expenseMap = {
        '캠퍼스 선교': subCatMap['expense:캠퍼스 선교'],
        '식사 준비': subCatMap['expense:식사 준비'],
        '수련회': subCatMap['expense:수련회'],
        '교회 사역': subCatMap['expense:교회 사역'],
        '운영': subCatMap['expense:운영'],
        '복리후생': subCatMap['expense:복리후생'],
        '대외협력': subCatMap['expense:대외협력'],
        '예배 준비': subCatMap['expense:예배 준비'],
        '목회활동': subCatMap['expense:목회활동'],
    };

    const incomeMap = {
        '회입': subCatMap['income:회입'] || subCatMap['회입'],
    };

    console.log('Expense map:', JSON.stringify(expenseMap));
    console.log('Income map:', JSON.stringify(incomeMap));

    const CHAPLAINCY = 2; // 교목실

    // ============ 교목실 EXPENSES ============
    const expenses = [
        { date: '2026-02-05', amount: 90810, desc: '캠퍼스 사역비', cat: '캠퍼스 선교' },
        { date: '2026-02-05', amount: 543880, desc: '식사준비비', cat: '식사 준비' },
        { date: '2026-02-05', amount: 962940, desc: '겨울 수련', cat: '수련회' },
        { date: '2026-02-05', amount: 126600, desc: '후원자 관리및 외부 식사', cat: '교회 사역' },
        { date: '2026-02-05', amount: 120700, desc: '아기의자 구입', cat: '운영' },
        { date: '2026-02-05', amount: 82900, desc: '손님용 간식및 식', cat: '복리후생' },
        { date: '2026-02-05', amount: 195200, desc: '성도방문, 외부 간식', cat: '대외협력' },
        { date: '2026-02-05', amount: 19500, desc: '강대상 양초', cat: '예배 준비' },
        { date: '2026-02-05', amount: 113930, desc: '식사준비비', cat: '식사 준비' },
        { date: '2026-02-05', amount: 21400, desc: '수련회 준비비', cat: '수련회' },
        { date: '2026-02-05', amount: 86780, desc: '냅킨, 핸드타월', cat: '운영' },
        { date: '2026-02-05', amount: 176780, desc: '교목실 워크샵, 심방', cat: '대외협력' },
        { date: '2026-02-05', amount: 122530, desc: '말씀카드, 성탄준비', cat: '예배 준비' },
        { date: '2026-02-05', amount: 51000, desc: '주유비', cat: '목회활동', memo: '전도사' },
    ];

    // ============ 교목실 INCOME ============
    const income = [
        { date: '2026-01-23', amount: 4502000, donor: '회입', cat: '회입' },
        { date: '2026-02-11', amount: 57000, donor: '회입', cat: '회입' },
    ];

    console.log(`\n=== Inserting ${expenses.length} chaplaincy expenses ===`);
    for (const exp of expenses) {
        const subCatId = expenseMap[exp.cat];
        if (!subCatId) {
            console.error(`Missing subcategory for: ${exp.cat}`);
            continue;
        }
        const res = await fetch(`${BASE_URL}/api/transactions`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                date: exp.date,
                amount: exp.amount.toString(),
                description: exp.memo ? `${exp.desc} - ${exp.memo}` : exp.desc,
                accountId: CHAPLAINCY.toString(),
                subCategoryId: subCatId.toString(),
            }),
        });
        if (!res.ok) console.error(`Failed: ${exp.desc}`, await res.text());
        else console.log(`  ✓ ${exp.date} ${exp.cat}: ${exp.amount} - ${exp.desc}`);
    }

    console.log(`\n=== Inserting ${income.length} chaplaincy income entries ===`);
    for (const inc of income) {
        const subCatId = incomeMap[inc.cat];
        if (!subCatId) {
            console.error(`Missing subcategory for: ${inc.cat}`);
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
                needsReceipt: false,
                accountId: CHAPLAINCY.toString(),
                subCategoryId: subCatId.toString(),
            }),
        });
        if (!res.ok) console.error(`Failed: ${inc.donor}`, await res.text());
        else console.log(`  ✓ ${inc.date} ${inc.cat}: ${inc.amount} - ${inc.donor}`);
    }

    console.log(`\n=== DONE! ===`);
    console.log(`Inserted: ${expenses.length} expenses + ${income.length} income = ${expenses.length + income.length} total (교목실)`);
}

main().catch(console.error);
