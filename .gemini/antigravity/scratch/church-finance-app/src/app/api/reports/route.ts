import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { getMonthRange } from '@/lib/utils';
import { apiError } from '@/lib/apiResponse';

// GET /api/reports - Get monthly report data
export async function GET(request: NextRequest) {
    try {
        const url = new URL(request.url);
        const monthParam = url.searchParams.get('month'); // YYYY-MM

        const now = new Date();
        const year = monthParam ? parseInt(monthParam.split('-')[0]) : now.getFullYear();
        const month = monthParam ? parseInt(monthParam.split('-')[1]) : now.getMonth() + 1;

        const { start: startOfMonth, end: endOfMonth } = getMonthRange(year, month);

        // Get all categories with subcategories
        const categories = await prisma.category.findMany({
            include: {
                subCategories: {
                    orderBy: { sortOrder: 'asc' },
                    include: {
                        transactions: {
                            where: {
                                date: { gte: startOfMonth, lte: endOfMonth },
                            },
                            include: { account: true },
                        },
                    },
                },
            },
            orderBy: { sortOrder: 'asc' },
        });

        // Get accounts
        const accounts = await prisma.account.findMany({
            orderBy: { id: 'asc' },
        });

        // Build report
        const incomeCategories = categories.filter(c => c.type === 'income');
        const expenseCategories = categories.filter(c => c.type === 'expense');

        function buildCategoryReport(cats: typeof categories) {
            return cats.map(cat => {
                const subItems = cat.subCategories.map(sub => {
                    const byAccount: Record<string, number> = {};
                    let total = 0;
                    for (const acc of accounts) {
                        const sum = sub.transactions
                            .filter(t => t.accountId === acc.id)
                            .reduce((s, t) => s + t.amount, 0);
                        byAccount[acc.name] = sum;
                        total += sum;
                    }
                    return { name: sub.name, byAccount, total };
                });

                const categoryTotals: Record<string, number> = {};
                let categoryTotal = 0;
                for (const acc of accounts) {
                    const sum = subItems.reduce((s, item) => s + (item.byAccount[acc.name] || 0), 0);
                    categoryTotals[acc.name] = sum;
                    categoryTotal += sum;
                }

                return {
                    name: cat.name,
                    items: subItems,
                    totals: categoryTotals,
                    total: categoryTotal,
                };
            });
        }

        const incomeReport = buildCategoryReport(incomeCategories);
        const expenseReport = buildCategoryReport(expenseCategories);

        // Grand totals
        const grandIncome: Record<string, number> = {};
        const grandExpense: Record<string, number> = {};
        let totalIncome = 0;
        let totalExpense = 0;

        for (const acc of accounts) {
            grandIncome[acc.name] = incomeReport.reduce((s, c) => s + (c.totals[acc.name] || 0), 0);
            grandExpense[acc.name] = expenseReport.reduce((s, c) => s + (c.totals[acc.name] || 0), 0);
            totalIncome += grandIncome[acc.name];
            totalExpense += grandExpense[acc.name];
        }

        // Calculate previous month carryover using optimized queries
        const prevFiscalMonthEnd = new Date(startOfMonth.getTime() - 1);

        const prevIncome = await prisma.transaction.findMany({
            where: {
                date: { lte: prevFiscalMonthEnd },
                subCategory: { category: { type: 'income' } },
            },
            select: { accountId: true, amount: true },
        });
        const prevExpense = await prisma.transaction.findMany({
            where: {
                date: { lte: prevFiscalMonthEnd },
                subCategory: { category: { type: 'expense' } },
            },
            select: { accountId: true, amount: true },
        });

        const incomeByAccount: Record<number, number> = {};
        const expenseByAccount: Record<number, number> = {};
        for (const tx of prevIncome) {
            incomeByAccount[tx.accountId] = (incomeByAccount[tx.accountId] || 0) + tx.amount;
        }
        for (const tx of prevExpense) {
            expenseByAccount[tx.accountId] = (expenseByAccount[tx.accountId] || 0) + tx.amount;
        }

        const carryover: Record<string, number> = {};
        let totalCarryover = 0;
        for (const acc of accounts) {
            const inc = incomeByAccount[acc.id] || 0;
            const exp = expenseByAccount[acc.id] || 0;
            carryover[acc.name] = inc - exp;
            totalCarryover += carryover[acc.name];
        }

        return NextResponse.json({
            month: { year, month },
            accounts: accounts.map(a => a.name),
            incomeReport,
            expenseReport,
            grandIncome,
            grandExpense,
            totalIncome,
            totalExpense,
            carryover,
            totalCarryover,
            balance: {
                byAccount: Object.fromEntries(
                    accounts.map(a => [
                        a.name,
                        carryover[a.name] + (grandIncome[a.name] || 0) - (grandExpense[a.name] || 0),
                    ])
                ),
                total: totalCarryover + totalIncome - totalExpense,
            },
        });
    } catch (error) {
        return apiError('보고서 데이터를 불러오는데 실패했습니다', 500, error);
    }
}
