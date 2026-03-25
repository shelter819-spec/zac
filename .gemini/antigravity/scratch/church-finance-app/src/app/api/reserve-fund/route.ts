import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { apiError } from '@/lib/apiResponse';

// GET /api/reserve-fund — 전체 목적 목록 + 요약 + 거래 내역
export async function GET() {
    try {
        // Ensure "예비금" fund exists
        await prisma.purposeFund.upsert({
            where: { name: '예비금' },
            update: {},
            create: { name: '예비금', memo: '미지정 목적헌금 적립', isReserve: true, sortOrder: 9999 },
        });

        // Get all purpose funds with transactions
        const funds = await prisma.purposeFund.findMany({
            include: {
                transactions: { orderBy: { date: 'asc' } },
            },
            orderBy: [{ isReserve: 'asc' }, { sortOrder: 'asc' }, { name: 'asc' }],
        });

        // Build per-fund summary
        const fundSummaries = funds.map(fund => {
            const incomeTotal = fund.transactions
                .filter(t => t.type === 'income')
                .reduce((s, t) => s + t.amount, 0);
            const expenseTotal = fund.transactions
                .filter(t => t.type === 'expense')
                .reduce((s, t) => s + t.amount, 0);
            const balance = incomeTotal - expenseTotal;

            let status = '거래 없음';
            if (incomeTotal > 0 && expenseTotal === 0) status = '아직 미사용';
            else if (incomeTotal > 0 && expenseTotal >= incomeTotal) status = '전액 사용';
            else if (incomeTotal > 0 && expenseTotal > 0) status = '일부 사용';

            return {
                id: fund.id,
                name: fund.name,
                memo: fund.memo,
                isReserve: fund.isReserve,
                sortOrder: fund.sortOrder,
                incomeTotal,
                expenseTotal,
                balance,
                status,
                transactionCount: fund.transactions.length,
            };
        });

        // All transactions flat
        const allTransactions = funds.flatMap(fund =>
            fund.transactions.map(t => ({
                id: t.id,
                date: t.date,
                type: t.type,
                purposeFundId: t.purposeFundId,
                purposeName: fund.name,
                donor: t.donor,
                detail: t.detail,
                amount: t.amount,
                confirmMemo: t.confirmMemo,
            }))
        ).sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

        // Overall totals
        const totalIncome = fundSummaries.reduce((s, f) => s + f.incomeTotal, 0);
        const totalExpense = fundSummaries.reduce((s, f) => s + f.expenseTotal, 0);
        const totalBalance = totalIncome - totalExpense;

        // Verification stats
        const overSpentCount = fundSummaries.filter(f => f.balance < 0).length;
        const emptyPurposeTransactions = allTransactions.filter(t => !t.purposeFundId).length;
        const unusedFundCount = fundSummaries.filter(f => f.balance > 0 && f.expenseTotal === 0 && !f.isReserve).length;

        return NextResponse.json({
            funds: fundSummaries,
            transactions: allTransactions,
            summary: {
                totalIncome,
                totalExpense,
                totalBalance,
                fundCount: funds.length,
                transactionCount: allTransactions.length,
                overSpentCount,
                emptyPurposeTransactions,
                unusedFundCount,
            },
        });
    } catch (error) {
        return apiError('목적헌금 데이터를 불러오는데 실패했습니다', 500, error);
    }
}

// POST /api/reserve-fund — 새 목적(PurposeFund) 생성
export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const { name, memo = '' } = body;

        if (!name || !name.trim()) {
            return apiError('목적명을 입력해주세요', 400);
        }

        const fund = await prisma.purposeFund.create({
            data: { name: name.trim(), memo },
        });

        return NextResponse.json(fund, { status: 201 });
    } catch (error: unknown) {
        if (error && typeof error === 'object' && 'code' in error && (error as { code: string }).code === 'P2002') {
            return apiError('이미 같은 이름의 목적이 존재합니다', 409);
        }
        return apiError('목적 생성에 실패했습니다', 500, error);
    }
}

// PUT /api/reserve-fund — 목적 수정
export async function PUT(request: NextRequest) {
    try {
        const body = await request.json();
        const { id, name, memo } = body;

        if (!id) return apiError('ID가 필요합니다', 400);

        // Check if it's the reserve fund (cannot rename)
        const existing = await prisma.purposeFund.findUnique({ where: { id } });
        if (!existing) return apiError('목적을 찾을 수 없습니다', 404);

        const updateData: { name?: string; memo?: string } = {};
        if (name !== undefined && !existing.isReserve) updateData.name = name.trim();
        if (memo !== undefined) updateData.memo = memo;

        const updated = await prisma.purposeFund.update({
            where: { id },
            data: updateData,
        });

        return NextResponse.json(updated);
    } catch (error: unknown) {
        if (error && typeof error === 'object' && 'code' in error && (error as { code: string }).code === 'P2002') {
            return apiError('이미 같은 이름의 목적이 존재합니다', 409);
        }
        return apiError('목적 수정에 실패했습니다', 500, error);
    }
}

// DELETE /api/reserve-fund — 목적 삭제 (거래도 함께 삭제)
export async function DELETE(request: NextRequest) {
    try {
        const body = await request.json();
        const { id } = body;

        if (!id) return apiError('ID가 필요합니다', 400);

        const existing = await prisma.purposeFund.findUnique({ where: { id } });
        if (!existing) return apiError('목적을 찾을 수 없습니다', 404);
        if (existing.isReserve) return apiError('예비금 목적은 삭제할 수 없습니다', 400);

        await prisma.purposeFund.delete({ where: { id } });

        return NextResponse.json({ success: true });
    } catch (error) {
        return apiError('목적 삭제에 실패했습니다', 500, error);
    }
}
