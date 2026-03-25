import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { getMonthRange } from '@/lib/utils';
import { apiError } from '@/lib/apiResponse';

// GET /api/transactions - List transactions with optional filters
export async function GET(request: NextRequest) {
    try {
        const url = new URL(request.url);
        const accountId = url.searchParams.get('accountId');
        const month = url.searchParams.get('month'); // YYYY-MM format
        const type = url.searchParams.get('type'); // income or expense
        const search = url.searchParams.get('search'); // text search
        const dateFrom = url.searchParams.get('dateFrom'); // YYYY-MM-DD
        const dateTo = url.searchParams.get('dateTo'); // YYYY-MM-DD
        const amountMin = url.searchParams.get('amountMin');
        const amountMax = url.searchParams.get('amountMax');
        const categoryId = url.searchParams.get('categoryId');

        const where: Record<string, unknown> = {};

        if (accountId) {
            where.accountId = parseInt(accountId);
        }

        // Date filtering: date range takes precedence over month
        if (dateFrom || dateTo) {
            const dateFilter: Record<string, Date> = {};
            if (dateFrom) dateFilter.gte = new Date(dateFrom);
            if (dateTo) dateFilter.lte = new Date(dateTo + 'T23:59:59');
            where.date = dateFilter;
        } else if (month) {
            const [year, m] = month.split('-').map(Number);
            const { start, end } = getMonthRange(year, m);
            where.date = { gte: start, lte: end };
        }

        if (type || categoryId) {
            const subCategoryFilter: Record<string, unknown> = {};
            if (type) subCategoryFilter.category = { type };
            if (categoryId) subCategoryFilter.categoryId = parseInt(categoryId);
            where.subCategory = subCategoryFilter;
        }

        // Amount range
        if (amountMin || amountMax) {
            const amountFilter: Record<string, number> = {};
            if (amountMin) amountFilter.gte = parseInt(amountMin);
            if (amountMax) amountFilter.lte = parseInt(amountMax);
            where.amount = amountFilter;
        }

        // Text search (description, memo, or donorName)
        if (search) {
            where.OR = [
                { description: { contains: search } },
                { memo: { contains: search } },
                { donorName: { contains: search } },
            ];
        }

        const transactions = await prisma.transaction.findMany({
            where,
            include: {
                account: true,
                member: true,
                subCategory: {
                    include: { category: true },
                },
            },
            orderBy: { date: 'desc' },
        });

        return NextResponse.json(transactions);
    } catch (error) {
        return apiError('거래 목록을 불러오는데 실패했습니다', 500, error);
    }
}


// POST /api/transactions - Create transaction(s) — single or batch
export async function POST(request: NextRequest) {
    try {
        const body = await request.json();

        // Batch mode
        if (Array.isArray(body.items)) {
            const { date, accountId, items } = body;

            const results = await prisma.$transaction(
                items.map((item: {
                    subCategoryId: string;
                    amount: string;
                    description?: string;
                    memo?: string;
                    donorName?: string;
                    needsReceipt?: boolean;
                    memberId?: number | null;
                }) =>
                    prisma.transaction.create({
                        data: {
                            date: new Date(date),
                            amount: parseInt(item.amount),
                            description: item.description || '',
                            memo: item.memo || '',
                            donorName: item.donorName || '',
                            needsReceipt: item.needsReceipt || false,
                            accountId: parseInt(accountId),
                            subCategoryId: parseInt(item.subCategoryId),
                            ...(item.memberId ? { memberId: item.memberId } : {}),
                        },
                    })
                )
            );
            return NextResponse.json({ count: results.length }, { status: 201 });
        }

        // Single mode (backward compatible)
        const { date, amount, description, memo, accountId, subCategoryId, donorName, needsReceipt, memberId } = body;
        const transaction = await prisma.transaction.create({
            data: {
                date: new Date(date),
                amount: parseInt(amount),
                description: description || '',
                memo: memo || '',
                donorName: donorName || '',
                needsReceipt: needsReceipt || false,
                accountId: parseInt(accountId),
                subCategoryId: parseInt(subCategoryId),
                ...(memberId ? { memberId: parseInt(memberId) } : {}),
            },
            include: {
                account: true,
                member: true,
                subCategory: {
                    include: { category: true },
                },
            },
        });

        return NextResponse.json(transaction, { status: 201 });
    } catch (error) {
        return apiError('거래 생성에 실패했습니다', 500, error);
    }
}
