import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { getMonthRange } from '@/lib/utils';
import { apiError } from '@/lib/apiResponse';

// GET /api/dashboard - Get dashboard summary data
export async function GET(request: NextRequest) {
    try {
        const url = new URL(request.url);
        const monthParam = url.searchParams.get('month'); // YYYY-MM

        const now = new Date();
        const year = monthParam ? parseInt(monthParam.split('-')[0]) : now.getFullYear();
        const month = monthParam ? parseInt(monthParam.split('-')[1]) : now.getMonth() + 1;

        const { start: startOfMonth, end: endOfMonth } = getMonthRange(year, month);

        // Get accounts
        const accounts = await prisma.account.findMany({ orderBy: { id: 'asc' } });

        // Get all transactions for the month
        const transactions = await prisma.transaction.findMany({
            where: {
                date: { gte: startOfMonth, lte: endOfMonth },
            },
            include: {
                account: true,
                subCategory: {
                    include: { category: true },
                },
            },
            orderBy: { date: 'desc' },
        });

        // Calculate totals
        let totalIncome = 0;
        let totalExpense = 0;
        let churchIncome = 0;
        let churchExpense = 0;
        let chaplaincyIncome = 0;
        let chaplaincyExpense = 0;

        for (const tx of transactions) {
            if (tx.subCategory.category.type === 'income') {
                totalIncome += tx.amount;
                if (tx.account.type === 'church') churchIncome += tx.amount;
                else chaplaincyIncome += tx.amount;
            } else {
                totalExpense += tx.amount;
                if (tx.account.type === 'church') churchExpense += tx.amount;
                else chaplaincyExpense += tx.amount;
            }
        }

        // === Calculate carryover using targeted queries instead of loading ALL previous transactions ===
        const prevEnd = new Date(startOfMonth.getTime() - 1);

        // Get income/expense sums per account for all transactions before this fiscal month
        const prevIncome = await prisma.transaction.findMany({
            where: {
                date: { lte: prevEnd },
                subCategory: { category: { type: 'income' } },
            },
            select: { accountId: true, amount: true },
        });
        const prevExpense = await prisma.transaction.findMany({
            where: {
                date: { lte: prevEnd },
                subCategory: { category: { type: 'expense' } },
            },
            select: { accountId: true, amount: true },
        });

        // Aggregate by accountId
        const incomeByAccount: Record<number, number> = {};
        const expenseByAccount: Record<number, number> = {};
        for (const tx of prevIncome) {
            incomeByAccount[tx.accountId] = (incomeByAccount[tx.accountId] || 0) + tx.amount;
        }
        for (const tx of prevExpense) {
            expenseByAccount[tx.accountId] = (expenseByAccount[tx.accountId] || 0) + tx.amount;
        }

        // Get note adjustments for carryover
        const prevNotes = await prisma.note.findMany({
            where: {
                OR: [
                    { year: { lt: year } },
                    { year, month: { lt: month } },
                ],
            },
        });

        function getNoteAdjustment(accountType: string): number {
            let total = 0;
            for (const n of prevNotes) {
                if (n.type === accountType) {
                    total += (n.income || 0) - (n.expense || 0);
                }
            }
            return total;
        }

        // Note 조정값은 계정 타입별로 한 번만 합산 (계정 수와 무관하게)
        const churchNoteAdj = getNoteAdjustment('church');
        const chaplaincyNoteAdj = getNoteAdjustment('chaplaincy');

        let churchCarryover = 0;
        let chaplaincyCarryover = 0;
        for (const acc of accounts) {
            const inc = incomeByAccount[acc.id] || 0;
            const exp = expenseByAccount[acc.id] || 0;
            if (acc.type === 'chaplaincy') chaplaincyCarryover += inc - exp;
            else churchCarryover += inc - exp;
        }
        churchCarryover += churchNoteAdj;
        chaplaincyCarryover += chaplaincyNoteAdj;

        // Get recent transactions (last 5)
        const recentTransactions = transactions.slice(0, 5);

        // Category breakdown for chart — sorted by DB sortOrder
        const categoryBreakdown = new Map<string, { income: number; expense: number; sortOrder: number }>();
        for (const tx of transactions) {
            const cat = tx.subCategory.category;
            if (!categoryBreakdown.has(cat.name)) {
                categoryBreakdown.set(cat.name, { income: 0, expense: 0, sortOrder: cat.sortOrder });
            }
            const entry = categoryBreakdown.get(cat.name)!;
            if (cat.type === 'income') entry.income += tx.amount;
            else entry.expense += tx.amount;
        }

        const chartData = Array.from(categoryBreakdown.entries())
            .sort(([, a], [, b]) => a.sortOrder - b.sortOrder)
            .map(([name, data]) => ({
                name,
                수입: data.income,
                지출: data.expense,
            }));

        // Budget summary for the year
        const budgets = await prisma.budget.findMany({
            where: { year },
            include: { subCategory: { include: { category: true } } },
        });
        let budgetIncome = 0;
        let budgetExpense = 0;
        for (const b of budgets) {
            if (b.subCategory.category.type === 'income') budgetIncome += b.amount;
            else budgetExpense += b.amount;
        }

        return NextResponse.json({
            summary: {
                totalIncome,
                totalExpense,
                balance: totalIncome - totalExpense,
                churchIncome,
                churchExpense,
                churchBalance: churchIncome - churchExpense,
                chaplaincyIncome,
                chaplaincyExpense,
                chaplaincyBalance: chaplaincyIncome - chaplaincyExpense,
                churchCarryover,
                chaplaincyCarryover,
                totalCarryover: churchCarryover + chaplaincyCarryover,
            },
            budget: { income: budgetIncome, expense: budgetExpense },
            recentTransactions,
            chartData,
            month: { year, month },
        });
    } catch (error) {
        return apiError('대시보드 데이터를 불러오는데 실패했습니다', 500, error);
    }
}
