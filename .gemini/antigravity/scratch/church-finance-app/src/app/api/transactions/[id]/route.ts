import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { apiError } from '@/lib/apiResponse';

// DELETE /api/transactions/[id]
export async function DELETE(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;
        await prisma.transaction.delete({
            where: { id: parseInt(id) },
        });
        return NextResponse.json({ success: true });
    } catch (error) {
        return apiError('거래 삭제에 실패했습니다', 500, error);
    }
}

// PUT /api/transactions/[id] — Update a transaction
export async function PUT(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    try {
        const { id } = await params;
        const body = await request.json();
        const { date, amount, description, memo, accountId, subCategoryId, donorName, needsReceipt, memberId } = body;

        const updateData: Record<string, unknown> = {};
        if (date !== undefined) updateData.date = new Date(date);
        if (amount !== undefined) updateData.amount = parseInt(amount);
        if (description !== undefined) updateData.description = description;
        if (memo !== undefined) updateData.memo = memo;
        if (accountId !== undefined) updateData.accountId = parseInt(accountId);
        if (subCategoryId !== undefined) updateData.subCategoryId = parseInt(subCategoryId);
        if (donorName !== undefined) updateData.donorName = donorName;
        if (needsReceipt !== undefined) updateData.needsReceipt = needsReceipt;
        if (memberId !== undefined) updateData.memberId = memberId ? parseInt(memberId) : null;

        const transaction = await prisma.transaction.update({
            where: { id: parseInt(id) },
            data: updateData,
            include: {
                account: true,
                member: true,
                subCategory: {
                    include: { category: true },
                },
            },
        });

        return NextResponse.json(transaction);
    } catch (error) {
        return apiError('거래 수정에 실패했습니다', 500, error);
    }
}
