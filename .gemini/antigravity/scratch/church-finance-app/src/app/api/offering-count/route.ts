import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { apiError } from '@/lib/apiResponse';

// GET /api/offering-count?start=YYYY-MM-DD&end=YYYY-MM-DD
export async function GET(request: NextRequest) {
    try {
        const url = new URL(request.url);
        const startStr = url.searchParams.get('start');
        const endStr = url.searchParams.get('end');

        if (!startStr || !endStr) {
            return apiError('시작일과 종료일이 필요합니다', 400);
        }

        const start = new Date(startStr + 'T00:00:00');
        const end = new Date(endStr + 'T23:59:59');

        // Get all income transactions in the date range
        const transactions = await prisma.transaction.findMany({
            where: {
                date: { gte: start, lte: end },
                subCategory: { category: { type: 'income' } },
            },
            include: {
                member: true,
                subCategory: { include: { category: true } },
                account: true,
            },
            orderBy: { date: 'asc' },
        });

        // Split into receipt requested and non-receipt
        const withReceipt = transactions
            .filter(t => t.needsReceipt)
            .map(t => ({
                id: t.id,
                date: t.date,
                amount: t.amount,
                donorName: t.member?.name || t.donorName || '무명',
                categoryName: t.subCategory.category.name,
                subCategoryName: t.subCategory.name,
                description: t.description,
                accountName: t.account.name,
            }));

        const withoutReceipt = transactions
            .filter(t => !t.needsReceipt)
            .map(t => ({
                id: t.id,
                date: t.date,
                amount: t.amount,
                donorName: t.member?.name || t.donorName || '무명',
                categoryName: t.subCategory.category.name,
                subCategoryName: t.subCategory.name,
                description: t.description,
                accountName: t.account.name,
            }));

        const totalWithReceipt = withReceipt.reduce((s, t) => s + t.amount, 0);
        const totalWithoutReceipt = withoutReceipt.reduce((s, t) => s + t.amount, 0);

        return NextResponse.json({
            start: startStr,
            end: endStr,
            withReceipt,
            withoutReceipt,
            totalWithReceipt,
            totalWithoutReceipt,
            grandTotal: totalWithReceipt + totalWithoutReceipt,
            count: transactions.length,
        });
    } catch (error) {
        return apiError('헌금계수증 데이터를 불러오는데 실패했습니다', 500, error);
    }
}
