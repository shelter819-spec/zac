import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';

const MEMBER_FIELDS = [
    'name', 'memberType', 'residentNumber', 'phone', 'address', 'postalCode', 'memo',
    'birthDate', 'department', 'grade', 'maritalStatus', 'faithLevel', 'faithYears',
    'email', 'emergencyContact', 'homeAddress', 'previousChurch', 'position',
    'leader', 'cell', 'servicePreference',
];

// PUT /api/members/[id] - Update a member
export async function PUT(
    request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const { id } = await params;
    const memberId = parseInt(id);
    const body = await request.json();

    const data: Record<string, string> = {};
    for (const key of MEMBER_FIELDS) {
        if (body[key] !== undefined) data[key] = String(body[key] ?? '');
    }

    try {
        const member = await prisma.member.update({
            where: { id: memberId },
            data,
        });
        return NextResponse.json(member);
    } catch {
        return NextResponse.json({ error: '교인 수정에 실패했습니다' }, { status: 500 });
    }
}

// DELETE /api/members/[id] - Delete a member
export async function DELETE(
    _request: NextRequest,
    { params }: { params: Promise<{ id: string }> }
) {
    const { id } = await params;
    const memberId = parseInt(id);

    try {
        await prisma.member.delete({ where: { id: memberId } });
        return NextResponse.json({ success: true });
    } catch {
        return NextResponse.json({ error: '교인 삭제에 실패했습니다' }, { status: 500 });
    }
}
