import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { apiError } from '@/lib/apiResponse';

// GET /api/members/family-group - 가족 그룹 목록 조회
export async function GET() {
    try {
        const members = await prisma.member.findMany({
            where: { familyGroupId: { not: null } },
            orderBy: [{ familyGroupId: 'asc' }, { id: 'asc' }],
        });

        // Group by familyGroupId
        const groups: { [key: number]: typeof members } = {};
        for (const m of members) {
            const gid = m.familyGroupId!;
            if (!groups[gid]) groups[gid] = [];
            groups[gid].push(m);
        }

        // Find representative (the member whose id === familyGroupId)
        const result = Object.entries(groups).map(([gid, members]) => {
            const representative = members.find(m => m.id === Number(gid)) || members[0];
            return {
                familyGroupId: Number(gid),
                representative: { id: representative.id, name: representative.name },
                members: members.map(m => ({ id: m.id, name: m.name })),
            };
        });

        return NextResponse.json(result);
    } catch (error) {
        return apiError('가족 그룹 목록을 불러오는데 실패했습니다', 500, error);
    }
}

// POST /api/members/family-group - 가족 그룹 설정
// Body: { representativeId: number, memberIds: number[] }
export async function POST(request: NextRequest) {
    try {
        const body = await request.json();
        const { representativeId, memberIds } = body;

        if (!representativeId || !memberIds || !Array.isArray(memberIds)) {
            return apiError('대표자 ID와 구성원 ID 배열이 필요합니다', 400);
        }

        // Set familyGroupId for all members (including representative)
        const allIds = [...new Set([representativeId, ...memberIds])];

        await prisma.member.updateMany({
            where: { id: { in: allIds } },
            data: { familyGroupId: representativeId },
        });

        return NextResponse.json({ success: true, familyGroupId: representativeId, count: allIds.length });
    } catch (error) {
        return apiError('가족 그룹 설정에 실패했습니다', 500, error);
    }
}

// DELETE /api/members/family-group - 가족 그룹 해제
// Body: { familyGroupId: number }
export async function DELETE(request: NextRequest) {
    try {
        const body = await request.json();
        const { familyGroupId } = body;

        if (!familyGroupId) {
            return apiError('가족 그룹 ID가 필요합니다', 400);
        }

        await prisma.member.updateMany({
            where: { familyGroupId },
            data: { familyGroupId: null },
        });

        return NextResponse.json({ success: true });
    } catch (error) {
        return apiError('가족 그룹 해제에 실패했습니다', 500, error);
    }
}
