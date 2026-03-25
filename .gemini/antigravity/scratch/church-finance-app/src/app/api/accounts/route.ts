import { NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { apiError } from '@/lib/apiResponse';

// GET /api/accounts - List all accounts
export async function GET() {
    try {
        const accounts = await prisma.account.findMany({
            orderBy: { id: 'asc' },
        });
        return NextResponse.json(accounts);
    } catch (error) {
        return apiError('계좌 목록을 불러오는데 실패했습니다', 500, error);
    }
}
