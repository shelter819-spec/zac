import { NextResponse } from 'next/server';
import prisma from '@/lib/db';

// POST /api/categories/[id]/subcategories - Add subcategory to a category
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
    try {
        const { id } = await params;
        const { name, sortOrder } = await req.json();
        if (!name) {
            return NextResponse.json({ error: '이름은 필수입니다' }, { status: 400 });
        }
        const subCategory = await prisma.subCategory.create({
            data: {
                name,
                categoryId: parseInt(id),
                sortOrder: sortOrder ?? 0,
            },
        });
        return NextResponse.json(subCategory, { status: 201 });
    } catch (e: unknown) {
        const message = e instanceof Error ? e.message : 'Unknown error';
        if (message.includes('Unique constraint')) {
            return NextResponse.json({ error: '이미 존재하는 세부 항목입니다' }, { status: 409 });
        }
        return NextResponse.json({ error: message }, { status: 500 });
    }
}
