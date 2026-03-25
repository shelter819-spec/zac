import { NextResponse } from 'next/server';
import prisma from '@/lib/db';

// PUT /api/subcategories/[id] - Update a subcategory
export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
    try {
        const { id } = await params;
        const { name, sortOrder } = await req.json();
        const subCategory = await prisma.subCategory.update({
            where: { id: parseInt(id) },
            data: {
                ...(name !== undefined && { name }),
                ...(sortOrder !== undefined && { sortOrder }),
            },
        });
        return NextResponse.json(subCategory);
    } catch (e: unknown) {
        const message = e instanceof Error ? e.message : 'Unknown error';
        if (message.includes('Unique constraint')) {
            return NextResponse.json({ error: '이미 존재하는 세부 항목 이름입니다' }, { status: 409 });
        }
        return NextResponse.json({ error: message }, { status: 500 });
    }
}

// DELETE /api/subcategories/[id] - Delete a subcategory (only if no transactions)
export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
    try {
        const { id } = await params;
        const subId = parseInt(id);

        const txCount = await prisma.transaction.count({
            where: { subCategoryId: subId },
        });

        if (txCount > 0) {
            return NextResponse.json(
                { error: `이 세부 항목에 연결된 거래가 ${txCount}건 있어 삭제할 수 없습니다. 먼저 거래를 삭제하거나 이동해주세요.` },
                { status: 409 }
            );
        }

        await prisma.subCategory.delete({ where: { id: subId } });
        return NextResponse.json({ success: true });
    } catch (e: unknown) {
        const message = e instanceof Error ? e.message : 'Unknown error';
        return NextResponse.json({ error: message }, { status: 500 });
    }
}
