import { PrismaClient } from '.prisma/client';
import { PrismaBetterSqlite3 } from '@prisma/adapter-better-sqlite3';
import path from 'path';

const dbPath = path.resolve(process.cwd(), 'dev.db');
const adapter = new PrismaBetterSqlite3({ url: dbPath });
const prisma = new PrismaClient({ adapter });

async function main() {
    // Clean existing data
    await prisma.transaction.deleteMany({});
    await prisma.subCategory.deleteMany({});
    await prisma.category.deleteMany({});

    // Create Accounts
    const church = await prisma.account.upsert({
        where: { name: '교회' },
        update: {},
        create: { name: '교회', type: 'church' },
    });

    const chaplaincy = await prisma.account.upsert({
        where: { name: '교목실' },
        update: {},
        create: { name: '교목실', type: 'chaplaincy' },
    });

    // ========== 수입 카테고리 ==========
    const incomeCategories = [
        {
            name: '헌금',
            type: 'income',
            sortOrder: 1,
            subCategories: [
                { name: '주일 헌금', sortOrder: 1 },
                { name: '십일조', sortOrder: 2 },
                { name: '감사헌금', sortOrder: 3 },
                { name: '목적헌금', sortOrder: 4 },
                { name: '절기헌금', sortOrder: 5 },
                { name: '건축헌금', sortOrder: 6 },
            ],
        },
        {
            name: '기타',
            type: 'income',
            sortOrder: 2,
            subCategories: [
                { name: '이자', sortOrder: 1 },
            ],
        },
        {
            name: '부담금',
            type: 'income',
            sortOrder: 3,
            subCategories: [
                { name: '회입', sortOrder: 1 },
            ],
        },
    ];

    // ========== 지출 카테고리 ==========
    const expenseCategories = [
        {
            name: '부담금',
            type: 'expense',
            sortOrder: 1,
            subCategories: [
                { name: '학교회입', sortOrder: 1 },
            ],
        },
        {
            name: '예배',
            type: 'expense',
            sortOrder: 2,
            subCategories: [
                { name: '예배 준비', sortOrder: 1 },
                { name: '찬양팀 사례', sortOrder: 2 },
                { name: '외부강사 사례', sortOrder: 3 },
            ],
        },
        {
            name: '선교',
            type: 'expense',
            sortOrder: 3,
            subCategories: [
                { name: '캠퍼스 선교', sortOrder: 1 },
                { name: '국내 선교', sortOrder: 2 },
                { name: '해외 선교', sortOrder: 3 },
            ],
        },
        {
            name: '친교',
            type: 'expense',
            sortOrder: 4,
            subCategories: [
                { name: '식사 준비', sortOrder: 1 },
                { name: '경조비', sortOrder: 2 },
            ],
        },
        {
            name: '사역',
            type: 'expense',
            sortOrder: 5,
            subCategories: [
                { name: '수련회', sortOrder: 1 },
                { name: '교회 사역', sortOrder: 2 },
                { name: '구제 사역', sortOrder: 3 },
            ],
        },
        {
            name: '행정',
            type: 'expense',
            sortOrder: 6,
            subCategories: [
                { name: '운영', sortOrder: 1 },
                { name: '목회활동', sortOrder: 2 },
                { name: '대외협력', sortOrder: 3 },
                { name: '유지보수비', sortOrder: 4 },
                { name: '감가상각비', sortOrder: 5 },
                { name: '복리후생', sortOrder: 6 },
            ],
        },
    ];

    for (const cat of [...incomeCategories, ...expenseCategories]) {
        const category = await prisma.category.create({
            data: { name: cat.name, type: cat.type, sortOrder: cat.sortOrder },
        });

        for (const sub of cat.subCategories) {
            await prisma.subCategory.create({
                data: {
                    name: sub.name,
                    categoryId: category.id,
                    sortOrder: sub.sortOrder,
                },
            });
        }
    }

    // ========== 교인 명부 ==========
    await prisma.member.deleteMany({});
    const member1 = await prisma.member.create({ data: { name: '김성도', phone: '010-1234-5678', address: '서울시 강남구', postalCode: '06000' } });
    const member2 = await prisma.member.create({ data: { name: '이집사', phone: '010-2345-6789', address: '서울시 서초구', postalCode: '06500' } });
    const member3 = await prisma.member.create({ data: { name: '박장로', phone: '010-3456-7890', address: '서울시 송파구', postalCode: '05500' } });

    // Add sample transactions
    const now = new Date();
    const thisMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const sundayOffering = await prisma.subCategory.findFirst({ where: { name: '주일 헌금' } });
    const tithe = await prisma.subCategory.findFirst({ where: { name: '십일조' } });
    const worshipPrep = await prisma.subCategory.findFirst({ where: { name: '예배 준비' } });
    const mealPrep = await prisma.subCategory.findFirst({ where: { name: '식사 준비' } });
    const operations = await prisma.subCategory.findFirst({ where: { name: '운영' } });

    if (sundayOffering && tithe && worshipPrep && mealPrep && operations) {
        const sampleTransactions = [
            { date: new Date(thisMonth.getFullYear(), thisMonth.getMonth(), 2), amount: 500000, description: '주일헌금', donorName: '김성도', needsReceipt: true, memberId: member1.id, accountId: church.id, subCategoryId: sundayOffering.id },
            { date: new Date(thisMonth.getFullYear(), thisMonth.getMonth(), 2), amount: 300000, description: '주일헌금', donorName: '이집사', needsReceipt: true, memberId: member2.id, accountId: church.id, subCategoryId: sundayOffering.id },
            { date: new Date(thisMonth.getFullYear(), thisMonth.getMonth(), 2), amount: 700000, description: '주일헌금', donorName: '박장로', needsReceipt: true, memberId: member3.id, accountId: church.id, subCategoryId: sundayOffering.id },
            { date: new Date(thisMonth.getFullYear(), thisMonth.getMonth(), 5), amount: 200000, description: '십일조', donorName: '김성도', needsReceipt: true, memberId: member1.id, accountId: church.id, subCategoryId: tithe.id },
            { date: new Date(thisMonth.getFullYear(), thisMonth.getMonth(), 5), amount: 300000, description: '십일조', donorName: '박장로', needsReceipt: true, memberId: member3.id, accountId: church.id, subCategoryId: tithe.id },
            { date: new Date(thisMonth.getFullYear(), thisMonth.getMonth(), 9), amount: 1000000, description: '주일헌금', donorName: '', needsReceipt: false, accountId: church.id, subCategoryId: sundayOffering.id },
            { date: new Date(thisMonth.getFullYear(), thisMonth.getMonth(), 10), amount: 150000, description: '예배 준비 비용', donorName: '', needsReceipt: false, accountId: church.id, subCategoryId: worshipPrep.id },
            { date: new Date(thisMonth.getFullYear(), thisMonth.getMonth(), 12), amount: 200000, description: '점심 식사 준비', donorName: '', needsReceipt: false, accountId: chaplaincy.id, subCategoryId: mealPrep.id },
            { date: new Date(thisMonth.getFullYear(), thisMonth.getMonth(), 10), amount: 300000, description: '교회 운영비', donorName: '', needsReceipt: false, accountId: church.id, subCategoryId: operations.id },
        ];

        for (const tx of sampleTransactions) {
            await prisma.transaction.create({ data: tx });
        }
    }

    console.log('✅ Seed completed successfully');
}

main()
    .catch((e) => {
        console.error(e);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });

