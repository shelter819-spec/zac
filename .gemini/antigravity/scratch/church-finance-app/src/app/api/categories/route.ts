import { NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { apiError } from '@/lib/apiResponse';

// GET /api/categories - List all categories with subcategories
export async function GET() {
    try {
        const categories = await prisma.category.findMany({
            include: {
                subCategories: {
                    orderBy: { sortOrder: 'asc' },
                    include: { _count: { select: { transactions: true } } },
                },
            },
            orderBy: { sortOrder: 'asc' },
        });
        return NextResponse.json(categories);
    } catch (error) {
        return apiError('카테고리 목록을 불러오는데 실패했습니다', 500, error);
    }
}

// POST /api/categories - Create a new category
export async function POST(req: Request) {
    try {
        const { name, type, sortOrder } = await req.json();
        if (!name || !type) {
            return apiError('이름과 유형은 필수입니다', 400);
        }
        const category = await prisma.category.create({
            data: { name, type, sortOrder: sortOrder ?? 0 },
            include: { subCategories: true },
        });
        return NextResponse.json(category, { status: 201 });
    } catch (error: unknown) {
        const message = error instanceof Error ? error.message : 'Unknown error';
        if (message.includes('Unique constraint')) {
            return apiError('이미 존재하는 카테고리입니다', 409);
        }
        return apiError('카테고리 생성에 실패했습니다', 500, error);
    }
}
