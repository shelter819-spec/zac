import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { apiError } from '@/lib/apiResponse';

// GET /api/church-info - Get church info (singleton)
export async function GET() {
    try {
        let info = await prisma.churchInfo.findFirst();
        if (!info) {
            info = await prisma.churchInfo.create({ data: {} });
        }
        return NextResponse.json(info);
    } catch (error) {
        return apiError('교회 정보를 불러오는데 실패했습니다', 500, error);
    }
}

// PUT /api/church-info - Update church info
export async function PUT(request: NextRequest) {
    try {
        const body = await request.json();
        const { name, representative, address, phone } = body;

        let info = await prisma.churchInfo.findFirst();
        if (!info) {
            info = await prisma.churchInfo.create({
                data: { name: name || '', representative: representative || '', address: address || '', phone: phone || '' },
            });
        } else {
            info = await prisma.churchInfo.update({
                where: { id: info.id },
                data: { name: name || '', representative: representative || '', address: address || '', phone: phone || '' },
            });
        }
        return NextResponse.json(info);
    } catch (error) {
        return apiError('교회 정보 저장에 실패했습니다', 500, error);
    }
}
