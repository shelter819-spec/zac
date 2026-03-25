import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { getMonthRange } from '@/lib/utils';
import { apiError } from '@/lib/apiResponse';

// GET /api/summary?month=YYYY-MM&months=6
export async function GET(request: NextRequest) {
    try {
        const url = new URL(request.url);
        const monthParam = url.searchParams.get('month');
        const monthsBack = parseInt(url.searchParams.get('months') || '6');

        const now = new Date();
        const year = monthParam ? parseInt(monthParam.split('-')[0]) : now.getFullYear();
        const month = monthParam ? parseInt(monthParam.split('-')[1]) : now.getMonth() + 1;

        // Get accounts
        const accounts = await prisma.account.findMany({ orderBy: { id: 'asc' } });

        // Build current month summary
        const { start, end } = getMonthRange(year, month);

        const categories = await prisma.category.findMany({
            include: {
                subCategories: {
                    orderBy: { sortOrder: 'asc' },
                    include: {
                        transactions: {
                            where: { date: { gte: start, lte: end } },
                            include: { account: true },
                        },
                    },
                },
            },
            orderBy: { sortOrder: 'asc' },
        });

        // Calculate carryover using optimized queries (only select needed fields)
        const prevEnd = new Date(start.getTime() - 1);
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

        const incomeByAccount: Record<number, number> = {};
        const expenseByAccount: Record<number, number> = {};
        for (const tx of prevIncome) {
            incomeByAccount[tx.accountId] = (incomeByAccount[tx.accountId] || 0) + tx.amount;
        }
        for (const tx of prevExpense) {
            expenseByAccount[tx.accountId] = (expenseByAccount[tx.accountId] || 0) + tx.amount;
        }

        // Get all notes — filtered by those strictly BEFORE the target month (이월금은 이전 달까지의 합산)
        const allNotes = await prisma.note.findMany({});
        function getInitialCarryover(accountType: string, targetYear: number, targetMonth: number): number {
            let total = 0;
            for (const n of allNotes) {
                if (n.type === accountType && (n.year < targetYear || (n.year === targetYear && n.month < targetMonth))) {
                    total += (n.income || 0) - (n.expense || 0);
                }
            }
            return total;
        }

        const carryover: Record<string, number> = {};
        for (const acc of accounts) {
            const inc = incomeByAccount[acc.id] || 0;
            const exp = expenseByAccount[acc.id] || 0;
            const accType = acc.type === 'chaplaincy' ? 'chaplaincy' : 'church';
            carryover[acc.name] = inc - exp + getInitialCarryover(accType, year, month);
        }

        // Category breakdown for current month
        const incomeCategories = categories.filter(c => c.type === 'income');
        const expenseCategories = categories.filter(c => c.type === 'expense');

        function buildBreakdown(cats: typeof categories) {
            return cats.map(cat => {
                const items = cat.subCategories.map(sub => {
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

                const totals: Record<string, number> = {};
                let total = 0;
                for (const acc of accounts) {
                    const sum = items.reduce((s, i) => s + (i.byAccount[acc.name] || 0), 0);
                    totals[acc.name] = sum;
                    total += sum;
                }
                return { name: cat.name, items, totals, total };
            });
        }

        const incomeBreakdown = buildBreakdown(incomeCategories);
        const expenseBreakdown = buildBreakdown(expenseCategories);

        // Account totals
        const accountSummary: Record<string, { income: number; expense: number; carryover: number; balance: number }> = {};
        for (const acc of accounts) {
            const income = incomeBreakdown.reduce((s, c) => s + (c.totals[acc.name] || 0), 0);
            const expense = expenseBreakdown.reduce((s, c) => s + (c.totals[acc.name] || 0), 0);
            const co = carryover[acc.name] || 0;
            accountSummary[acc.name] = {
                income,
                expense,
                carryover: co,
                balance: co + income - expense,
            };
        }

        // === Trend data: fetch ALL transactions for the entire trend range in ONE query ===
        let trendStartYear = year;
        let trendStartMonth = month - (monthsBack - 1);
        while (trendStartMonth <= 0) { trendStartMonth += 12; trendStartYear--; }
        const { start: trendRangeStart } = getMonthRange(trendStartYear, trendStartMonth);

        // Single query for all trend period transactions
        const allTrendTx = await prisma.transaction.findMany({
            where: {
                date: { gte: trendRangeStart, lte: end },
            },
            select: {
                date: true,
                amount: true,
                accountId: true,
                subCategory: { select: { category: { select: { type: true } } } },
            },
        });

        // Also get all previous transactions before trend start for carryover calculations
        const allBeforeTrendIncome = await prisma.transaction.findMany({
            where: {
                date: { lt: trendRangeStart },
                subCategory: { category: { type: 'income' } },
            },
            select: { accountId: true, amount: true },
        });
        const allBeforeTrendExpense = await prisma.transaction.findMany({
            where: {
                date: { lt: trendRangeStart },
                subCategory: { category: { type: 'expense' } },
            },
            select: { accountId: true, amount: true },
        });

        // Build base carryover at trend start
        const baseIncByAcc: Record<number, number> = {};
        const baseExpByAcc: Record<number, number> = {};
        for (const tx of allBeforeTrendIncome) {
            baseIncByAcc[tx.accountId] = (baseIncByAcc[tx.accountId] || 0) + tx.amount;
        }
        for (const tx of allBeforeTrendExpense) {
            baseExpByAcc[tx.accountId] = (baseExpByAcc[tx.accountId] || 0) + tx.amount;
        }

        const trend: Array<{
            label: string;
            month: number;
            year: number;
            accounts: Record<string, { income: number; expense: number; balance: number }>;
        }> = [];

        // Running carryover per account
        const runningCarryover: Record<number, number> = {};
        for (const acc of accounts) {
            const accType = acc.type === 'chaplaincy' ? 'chaplaincy' : 'church';
            runningCarryover[acc.id] = (baseIncByAcc[acc.id] || 0) - (baseExpByAcc[acc.id] || 0) +
                getInitialCarryover(accType, trendStartYear, trendStartMonth);
        }

        for (let i = 0; i < monthsBack; i++) {
            let tYear = trendStartYear;
            let tMonth = trendStartMonth + i;
            while (tMonth > 12) { tMonth -= 12; tYear++; }

            const { start: tStart, end: tEnd } = getMonthRange(tYear, tMonth);

            // Filter trend transactions for this month from the pre-fetched data
            const tAccounts: Record<string, { income: number; expense: number; balance: number }> = {};
            for (const acc of accounts) {
                let inc = 0, exp = 0;
                for (const tx of allTrendTx) {
                    const txDate = new Date(tx.date);
                    if (tx.accountId === acc.id && txDate >= tStart && txDate <= tEnd) {
                        if (tx.subCategory.category.type === 'income') inc += tx.amount;
                        else exp += tx.amount;
                    }
                }
                const co = runningCarryover[acc.id];
                tAccounts[acc.name] = { income: inc, expense: exp, balance: co + inc - exp };

                // Update running carryover for next month
                runningCarryover[acc.id] = co + inc - exp;
            }

            trend.push({ label: `${tMonth}월`, month: tMonth, year: tYear, accounts: tAccounts });
        }

        // Get notes for this month
        const notes = await prisma.note.findMany({
            where: { year, month },
        });

        const noteMap: Record<string, { income: number; expense: number; content: string }> = {};
        for (const n of notes) {
            noteMap[n.type] = { income: n.income, expense: n.expense, content: n.content };
        }

        return NextResponse.json({
            month: { year, month },
            accounts: accounts.map(a => a.name),
            accountSummary,
            incomeBreakdown,
            expenseBreakdown,
            trend,
            notes: noteMap,
        });
    } catch (error) {
        return apiError('재무 요약 데이터를 불러오는데 실패했습니다', 500, error);
    }
}
