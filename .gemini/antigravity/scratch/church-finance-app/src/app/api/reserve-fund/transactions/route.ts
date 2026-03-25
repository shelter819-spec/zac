import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { apiError } from '@/lib/apiResponse';

// POST /api/reserve-fund/transactions — 거래 추가
export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const { date, type, purposeFundId, donor = '', detail = '', amount, confirmMemo = '' } = body;

        if (!date || !type || !purposeFundId || !amount) {
            return apiError('날짜, 구분, 목적, 금액은 필수입니다', 400);
        }

        if (!['income', 'expense'].includes(type)) {
            return apiError('구분은 income 또는 expense여야 합니다', 400);
        }

        const fund = await prisma.purposeFund.findUnique({ where: { id: purposeFundId } });
        if (!fund) return apiError('해당 목적을 찾을 수 없습니다', 404);

        const transaction = await prisma.purposeTransaction.create({
            data: {
                date: new Date(date),
                type,
                purposeFundId,
                donor,
                detail,
                amount: Math.round(amount),
                confirmMemo,
            },
        });

        return NextResponse.json(transaction, { status: 201 });
    } catch (error) {
        return apiError('거래 추가에 실패했습니다', 500, error);
    }
}

// PUT /api/reserve-fund/transactions — 거래 수정
export async function PUT(request: NextRequest) {
    try {
        const body = await request.json();
        const { id, date, type, purposeFundId, donor, detail, amount, confirmMemo } = body;

        if (!id) return apiError('거래 ID가 필요합니다', 400);

        const existing = await prisma.purposeTransaction.findUnique({ where: { id } });
        if (!existing) return apiError('거래를 찾을 수 없습니다', 404);

        const updateData: Record<string, unknown> = {};
        if (date !== undefined) updateData.date = new Date(date);
        if (type !== undefined) updateData.type = type;
        if (purposeFundId !== undefined) updateData.purposeFundId = purposeFundId;
        if (donor !== undefined) updateData.donor = donor;
        if (detail !== undefined) updateData.detail = detail;
        if (amount !== undefined) updateData.amount = Math.round(amount);
        if (confirmMemo !== undefined) updateData.confirmMemo = confirmMemo;

        const updated = await prisma.purposeTransaction.update({
            where: { id },
            data: updateData,
        });

        return NextResponse.json(updated);
    } catch (error) {
        return apiError('거래 수정에 실패했습니다', 500, error);
    }
}

// DELETE /api/reserve-fund/transactions — 거래 삭제
export async function DELETE(request: NextRequest) {
    try {
        const body = await request.json();
        const { id } = body;

        if (!id) return apiError('거래 ID가 필요합니다', 400);

        const existing = await prisma.purposeTransaction.findUnique({ where: { id } });
        if (!existing) return apiError('거래를 찾을 수 없습니다', 404);

        await prisma.purposeTransaction.delete({ where: { id } });

        return NextResponse.json({ success: true });
    } catch (error) {
        return apiError('거래 삭제에 실패했습니다', 500, error);
    }
}
