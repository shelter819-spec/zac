import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/db';
import { apiError } from '@/lib/apiResponse';

export async function GET(request: NextRequest) {
    try {
        const url = new URL(request.url);
        const yearParam = url.searchParams.get('year');
        const monthParam = url.searchParams.get('month');

        // Determine filter range
        let startDate: Date;
        let endDate: Date;
        let groupBy: 'year' | 'month' | 'week' = 'year';

        if (yearParam && monthParam) {
            groupBy = 'week';
            const y = parseInt(yearParam);
            const m = parseInt(monthParam);
            startDate = new Date(y, m - 1, 1);
            endDate = new Date(y, m, 0, 23, 59, 59);
        } else if (yearParam) {
            groupBy = 'month';
            const y = parseInt(yearParam);
            startDate = new Date(y, 0, 1);
            endDate = new Date(y, 11, 31, 23, 59, 59);
        } else {
            groupBy = 'year';
            const now = new Date();
            startDate = new Date(now.getFullYear() - 4, 0, 1);
            endDate = new Date(now.getFullYear(), 11, 31, 23, 59, 59);
        }

        // 1. Get Offering Category ID
        const offeringCategory = await prisma.category.findFirst({
            where: { name: '헌금', type: 'income' },
            include: { subCategories: true }
        });

        if (!offeringCategory) {
            return NextResponse.json({ chartData: [], tableData: [], summary: { total: 0 } });
        }

        // 2. Fetch Transactions
        const transactions = await prisma.transaction.findMany({
            where: {
                date: { gte: startDate, lte: endDate },
                subCategory: {
                    categoryId: offeringCategory.id
                }
            },
            include: {
                subCategory: true
            },
            orderBy: { date: 'asc' }
        });

        // 3. Process Data
        interface ChartEntry {
            name: string;
            total: number;
            [subCategoryName: string]: string | number;
        }
        const chartDataMap: Record<string, ChartEntry> = {};
        const subCategoryTotals: Record<string, number> = {};
        let totalAmount = 0;

        // Initialize chart keys based on groupBy
        if (groupBy === 'year') {
            const startY = startDate.getFullYear();
            const endY = endDate.getFullYear();
            for (let y = startY; y <= endY; y++) {
                chartDataMap[y] = { name: `${y}년`, total: 0 };
            }
        } else if (groupBy === 'month') {
            for (let m = 0; m < 12; m++) {
                const key = `${m + 1}월`;
                chartDataMap[key] = { name: key, total: 0 };
            }
        } else if (groupBy === 'week') {
            for (let w = 1; w <= 6; w++) {
                chartDataMap[`${w}주`] = { name: `${w}주`, total: 0 };
            }
        }

        // Accumulate
        for (const tx of transactions) {
            totalAmount += tx.amount;

            // Subcategory Breakdown
            const subName = tx.subCategory.name;
            subCategoryTotals[subName] = (subCategoryTotals[subName] || 0) + tx.amount;

            // Chart Grouping
            let key = '';
            const d = new Date(tx.date);

            if (groupBy === 'year') {
                key = d.getFullYear().toString();
            } else if (groupBy === 'month') {
                key = `${d.getMonth() + 1}월`;
            } else if (groupBy === 'week') {
                const weekNum = Math.ceil(d.getDate() / 7);
                key = `${weekNum}주`;
            }

            if (!chartDataMap[key]) {
                chartDataMap[key] = { name: key, total: 0 };
            }

            // Add to total
            chartDataMap[key].total += tx.amount;

            // Add breakdown by subcategory for Stacked Bar/Line chart
            if (!chartDataMap[key][subName]) chartDataMap[key][subName] = 0;
            (chartDataMap[key][subName] as number) += tx.amount;
        }

        // Format Chart Data
        const chartData = Object.values(chartDataMap);

        // Format Table Data
        const tableData = Object.entries(subCategoryTotals)
            .map(([name, value]) => ({ name, value }))
            .sort((a, b) => b.value - a.value);

        // Get available years for filter
        const oldestTx = await prisma.transaction.findFirst({
            where: { subCategory: { categoryId: offeringCategory.id } },
            orderBy: { date: 'asc' },
            select: { date: true }
        });

        const minYear = oldestTx ? oldestTx.date.getFullYear() : new Date().getFullYear();
        const maxYear = new Date().getFullYear();
        const years = Array.from({ length: maxYear - minYear + 1 }, (_, i) => maxYear - i);

        return NextResponse.json({
            summary: {
                total: totalAmount,
                average: totalAmount / (chartData.length || 1),
            },
            chartData,
            tableData,
            filterOptions: {
                years
            },
            period: {
                type: groupBy,
                year: yearParam,
                month: monthParam
            }
        });
    } catch (error) {
        return apiError('헌금 분석 데이터를 불러오는데 실패했습니다', 500, error);
    }
}
