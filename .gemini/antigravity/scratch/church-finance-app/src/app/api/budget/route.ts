import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { getMonthRange } from '@/lib/utils';
import { apiError } from '@/lib/apiResponse';

// GET /api/budget?year=YYYY — Get budgets with monthly actuals per account
export async function GET(request: NextRequest) {
    try {
        const url = new URL(request.url);
        const yearParam = url.searchParams.get('year');
        const year = yearParam ? parseInt(yearParam) : new Date().getFullYear();

        // Get accounts
        const accounts = await prisma.account.findMany({ orderBy: { id: 'asc' } });

        // Get budgets for this year (now with accountId)
        const budgets = await prisma.budget.findMany({
            where: { year },
            include: {
                subCategory: { include: { category: true } },
                account: true,
            },
        });

        // Build budget map: "accountId:subCategoryId" -> amount
        const budgetMap: Record<string, number> = {};
        for (const b of budgets) {
            budgetMap[`${b.accountId}:${b.subCategoryId}`] = b.amount;
        }

        // Get all categories with subcategories
        const categories = await prisma.category.findMany({
            include: { subCategories: { orderBy: { sortOrder: 'asc' } } },
            orderBy: { sortOrder: 'asc' },
        });

        // === Optimized: Fetch ALL transactions for the fiscal year in ONE query ===
        // Fiscal year: year/2/15 ~ (year+1)/2/14
        const fiscalMonths = [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 1, 2];
        const { start: fiscalYearStart } = getMonthRange(year, 3);
        const { end: fiscalYearEnd } = getMonthRange(year + 1, 2);

        const allTransactions = await prisma.transaction.findMany({
            where: {
                date: { gte: fiscalYearStart, lte: fiscalYearEnd },
            },
            select: {
                date: true,
                amount: true,
                accountId: true,
                subCategoryId: true,
                subCategory: { select: { category: { select: { type: true } } } },
            },
        });

        // Build monthly actuals by distributing transactions into fiscal months
        const monthlyActuals: Record<number, Record<string, number>> = {};
        const cumulativeActuals: Record<string, number> = {};

        for (const fm of fiscalMonths) {
            const my = fm >= 3 ? year : year + 1;
            const { start, end } = getMonthRange(my, fm);

            const monthData: Record<string, number> = {};
            for (const tx of allTransactions) {
                const txDate = new Date(tx.date);
                if (txDate >= start && txDate <= end) {
                    const key = `${tx.accountId}:${tx.subCategoryId}`;
                    if (!monthData[key]) monthData[key] = 0;
                    monthData[key] += tx.amount;

                    if (!cumulativeActuals[key]) cumulativeActuals[key] = 0;
                    cumulativeActuals[key] += tx.amount;
                }
            }

            monthlyActuals[fm] = monthData;
        }

        return NextResponse.json({
            year,
            accounts: accounts.map(a => ({ id: a.id, name: a.name })),
            categories,
            budgetMap,
            monthlyActuals,
            cumulativeActuals,
        });
    } catch (error) {
        return apiError('예산 데이터를 불러오는데 실패했습니다', 500, error);
    }
}

// POST /api/budget — Upsert budgets with accountId
export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const { year, items } = body; // items: [{subCategoryId, accountId, amount}]

        const results = await prisma.$transaction(
            items.map((item: { subCategoryId: number; accountId: number; amount: number }) =>
                prisma.budget.upsert({
                    where: {
                        year_subCategoryId_accountId: {
                            year,
                            subCategoryId: item.subCategoryId,
                            accountId: item.accountId,
                        },
                    },
                    update: { amount: item.amount },
                    create: {
                        year,
                        subCategoryId: item.subCategoryId,
                        accountId: item.accountId,
                        amount: item.amount,
                    },
                })
            )
        );

        return NextResponse.json({ count: results.length }, { status: 200 });
    } catch (error) {
        return apiError('예산 저장에 실패했습니다', 500, error);
    }
}
