import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { apiError } from '@/lib/apiResponse';

const MEMBER_FIELDS = [
    'name', 'memberType', 'residentNumber', 'phone', 'address', 'postalCode', 'memo',
    'birthDate', 'department', 'grade', 'maritalStatus', 'faithLevel', 'faithYears',
    'email', 'emergencyContact', 'homeAddress', 'previousChurch', 'position',
    'leader', 'cell', 'servicePreference',
];

function pickFields(body: Record<string, unknown>) {
    const data: Record<string, string> = {};
    for (const key of MEMBER_FIELDS) {
        if (body[key] !== undefined) data[key] = String(body[key] ?? '');
    }
    return data;
}

// GET /api/members - List members with optional search + type filter
export async function GET(request: NextRequest) {
    try {
        const url = new URL(request.url);
        const search = url.searchParams.get('search');
        const memberType = url.searchParams.get('type'); // "korean" or "international"

        const where: Record<string, unknown> = {};
        if (search) where.name = { contains: search };
        if (memberType) where.memberType = memberType;

        const members = await prisma.member.findMany({
            where,
            orderBy: { name: 'asc' },
        });

        return NextResponse.json(members);
    } catch (error) {
        return apiError('교인 목록을 불러오는데 실패했습니다', 500, error);
    }
}

// POST /api/members - Create a new member
export async function POST(request: NextRequest) {
    try {
        const body = await request.json();

        if (!body.name) {
            return apiError('이름은 필수입니다', 400);
        }

        const data = pickFields(body) as { name: string; [key: string]: string };

        const member = await prisma.member.create({ data });

        return NextResponse.json(member, { status: 201 });
    } catch (error) {
        return apiError('교인 등록에 실패했습니다', 500, error);
    }
}
