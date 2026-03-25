import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { getFiscalMonth } from '@/lib/utils';

// GET /api/donation-receipts/excel?year=YYYY&grouped=true&month=M
export async function GET(request: NextRequest) {
    const url = new URL(request.url);
    const yearStr = url.searchParams.get('year');
    const year = yearStr ? parseInt(yearStr) : new Date().getFullYear();
    const grouped = url.searchParams.get('grouped') === 'true';
    const monthStr = url.searchParams.get('month');
    const filterMonth = monthStr ? parseInt(monthStr) : null;

    // 회계년도: 전년 12월 15일 ~ 당년 12월 14일
    const start = new Date(year - 1, 11, 15, 0, 0, 0, 0);
    const end = new Date(year, 11, 14, 23, 59, 59, 999);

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

    // Get all members for resident number lookup
    const allMembers = await prisma.member.findMany();
    const memberMap = new Map(allMembers.map(m => [m.id, m]));

    // Group by member/donorName (optionally by family group)
    const receiptMap = new Map<string, {
        name: string;
        residentNumber: string;
        address: string;
        postalCode: string;
        monthly: { [month: number]: number };
        total: number;
    }>();

    for (const tx of transactions) {
        const fiscal = getFiscalMonth(new Date(tx.date));
        if (fiscal.year !== year) continue;

        let key: string;
        let name: string;
        let residentNumber = '';
        let address = '';
        let postalCode = '';

        if (tx.memberId) {
            const member = memberMap.get(tx.memberId);
            if (grouped && member?.familyGroupId) {
                // Use family group representative
                const rep = memberMap.get(member.familyGroupId);
                key = `family_${member.familyGroupId}`;
                name = rep ? rep.name : member.name;
                residentNumber = rep?.residentNumber || member.residentNumber || '';
                address = rep?.address || member.address || '';
                postalCode = rep?.postalCode || member.postalCode || '';
            } else {
                key = `member_${tx.memberId}`;
                name = member?.name || tx.donorName || '이름 없음';
                residentNumber = member?.residentNumber || '';
                address = member?.address || '';
                postalCode = member?.postalCode || '';
            }
        } else {
            key = `name_${tx.donorName}`;
            name = tx.donorName || '이름 없음';
        }

        if (!receiptMap.has(key)) {
            receiptMap.set(key, { name, residentNumber, address, postalCode, monthly: {}, total: 0 });
        }

        const entry = receiptMap.get(key)!;
        const month = fiscal.month;
        entry.monthly[month] = (entry.monthly[month] || 0) + tx.amount;
        entry.total += tx.amount;
    }

    let rows = Array.from(receiptMap.values()).sort((a, b) => a.name.localeCompare(b.name, 'ko'));

    // If filtering by month, remove members with no amount in that month
    if (filterMonth) {
        rows = rows.filter(r => (r.monthly[filterMonth] || 0) > 0);
    }

    // Build CSV with BOM for Excel compatibility
    const BOM = '\uFEFF';

    if (filterMonth) {
        // Monthly CSV: simpler format with only the selected month
        const headers = ['이름', '주민등록번호', '주소', '우편번호', `${filterMonth}월 기부금액`];
        const csvRows = [headers.join(',')];
        for (const row of rows) {
            const cols = [
                `"${row.name}"`,
                `"${row.residentNumber}"`,
                `"${row.address}"`,
                `"${row.postalCode}"`,
                String(row.monthly[filterMonth] || 0),
            ];
            csvRows.push(cols.join(','));
        }
        // Totals row
        const monthTotal = rows.reduce((s, r) => s + (r.monthly[filterMonth] || 0), 0);
        csvRows.push(['합계', '', '', '', String(monthTotal)].join(','));

        const csv = BOM + csvRows.join('\n');
        return new NextResponse(csv, {
            headers: {
                'Content-Type': 'text/csv; charset=utf-8',
                'Content-Disposition': `attachment; filename="donation-receipts-${year}-${String(filterMonth).padStart(2, '0')}.csv"`,
            },
        });
    }

    // Annual CSV: all 12 months
    const headers = ['이름', '주민등록번호', '주소', '우편번호',
        '1월', '2월', '3월', '4월', '5월', '6월',
        '7월', '8월', '9월', '10월', '11월', '12월', '합계'];

    const csvRows = [headers.join(',')];
    for (const row of rows) {
        const cols = [
            `"${row.name}"`,
            `"${row.residentNumber}"`,
            `"${row.address}"`,
            `"${row.postalCode}"`,
            ...Array.from({ length: 12 }, (_, i) => String(row.monthly[i + 1] || 0)),
            String(row.total),
        ];
        csvRows.push(cols.join(','));
    }

    // Totals row
    const totals = ['합계', '', '', '',
        ...Array.from({ length: 12 }, (_, i) => String(rows.reduce((s, r) => s + (r.monthly[i + 1] || 0), 0))),
        String(rows.reduce((s, r) => s + r.total, 0)),
    ];
    csvRows.push(totals.join(','));

    const csv = BOM + csvRows.join('\n');

    return new NextResponse(csv, {
        headers: {
            'Content-Type': 'text/csv; charset=utf-8',
            'Content-Disposition': `attachment; filename="donation-receipts-${year}.csv"`,
        },
    });
}
