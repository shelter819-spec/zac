import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { getFiscalMonth } from '@/lib/utils';
import { apiError } from '@/lib/apiResponse';

// GET /api/donation-receipts?year=YYYY
// Returns members with needsReceipt transactions grouped by fiscal month
export async function GET(request: NextRequest) {
    try {
        const url = new URL(request.url);
        const yearStr = url.searchParams.get('year');
        const year = yearStr ? parseInt(yearStr) : new Date().getFullYear();

        // 회계년도: 전년 12월 15일 ~ 당년 12월 14일
        const start = new Date(year - 1, 11, 15, 0, 0, 0, 0);
        const end = new Date(year, 11, 14, 23, 59, 59, 999);

        // Get all receipt-flagged income transactions for the year
        const transactions = await prisma.transaction.findMany({
            where: {
                needsReceipt: true,
                date: { gte: start, lte: end },
                subCategory: { category: { type: 'income' } },
            },
            include: {
                member: true,
                subCategory: { include: { category: true } },
            },
            orderBy: { date: 'asc' },
        });

        // Group by member/donorName
        const memberMap = new Map<string, {
            memberId: number | null;
            name: string;
            residentNumber: string;
            address: string;
            monthly: { [month: number]: number };
            total: number;
            transactions: typeof transactions;
        }>();

        for (const tx of transactions) {
            const key = tx.memberId ? `member_${tx.memberId}` : `name_${tx.donorName}`;
            const name = tx.member?.name || tx.donorName || '이름 없음';

            if (!memberMap.has(key)) {
                memberMap.set(key, {
                    memberId: tx.memberId,
                    name,
                    residentNumber: tx.member?.residentNumber || '',
                    address: tx.member?.address || '',
                    monthly: {},
                    total: 0,
                    transactions: [],
                });
            }

            const entry = memberMap.get(key)!;
            const fiscal = getFiscalMonth(new Date(tx.date));
            // Only include transactions that fall within the requested fiscal year
            if (fiscal.year === year) {
                const month = fiscal.month;
                entry.monthly[month] = (entry.monthly[month] || 0) + tx.amount;
                entry.total += tx.amount;
                entry.transactions.push(tx);
            }
        }

        const result = Array.from(memberMap.values()).sort((a, b) => a.name.localeCompare(b.name, 'ko'));

        return NextResponse.json({ year, members: result });
    } catch (error) {
        return apiError('기부금영수증 데이터를 불러오는데 실패했습니다', 500, error);
    }
}
