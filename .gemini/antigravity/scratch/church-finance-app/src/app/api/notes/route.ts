import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { apiError } from '@/lib/apiResponse';

// GET /api/notes?year=YYYY&month=MM
export async function GET(request: NextRequest) {
    try {
        const url = new URL(request.url);
        const year = parseInt(url.searchParams.get('year') || String(new Date().getFullYear()));
        const month = parseInt(url.searchParams.get('month') || String(new Date().getMonth() + 1));

        const notes = await prisma.note.findMany({
            where: { year, month },
        });

        return NextResponse.json(notes);
    } catch (error) {
        return apiError('비고 데이터를 불러오는데 실패했습니다', 500, error);
    }
}

// POST /api/notes — upsert note
export async function POST(request: NextRequest) {
    try {
        const { year, month, type, income, expense, content } = await request.json();

        const note = await prisma.note.upsert({
            where: { year_month_type: { year, month, type } },
            update: { income: income || 0, expense: expense || 0, content: content || '' },
            create: { year, month, type, income: income || 0, expense: expense || 0, content: content || '' },
        });

        return NextResponse.json(note);
    } catch (error) {
        return apiError('비고 저장에 실패했습니다', 500, error);
    }
}
