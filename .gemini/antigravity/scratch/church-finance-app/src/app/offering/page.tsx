
'use client';

import { useState, useEffect } from 'react';
import {
    LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
    BarChart, Bar
} from 'recharts';
import { formatKRW } from '@/lib/utils';
import { ChevronLeft, ChevronRight, TrendingUp, Users, Calendar } from 'lucide-react';

interface OfferingSummary {
    total: number;
    average: number;
}

interface OfferingPageData {
    summary: OfferingSummary;
    chartData: any[]; // Array of { name: 'Jan', 'Tithe': 1000, 'Sunday': 500, total: 1500 }
    tableData: { name: string; value: number }[];
    filterOptions: {
        years: number[];
    };
    period: {
        type: 'year' | 'month' | 'week';
        year: string | null;
        month: string | null;
    };
}

const COLORS = ['#8884d8', '#82ca9d', '#ffc658', '#ff8042', '#a4de6c', '#d0ed57'];

export default function OfferingPage() {
    const [loading, setLoading] = useState(true);
    const [data, setData] = useState<OfferingPageData | null>(null);
    const [selectedYear, setSelectedYear] = useState<string>('');
    const [selectedMonth, setSelectedMonth] = useState<string>('');

    const fetchData = async () => {
        setLoading(true);
        try {
            const params = new URLSearchParams();
            if (selectedYear) params.append('year', selectedYear);
            if (selectedMonth) params.append('month', selectedMonth);

            const res = await fetch(`/api/offering?${params.toString()}`);
            const json = await res.json();
            setData(json);

            // Set initial selected year if empty
            if (!selectedYear && json.filterOptions?.years?.length > 0) {
                // Assuming we want to show all years initially, or the latest?
                // Let's keep 'All Years' (empty string) as default for overview
            }
        } catch (error) {
            console.error('Failed to fetch offering data:', error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, [selectedYear, selectedMonth]);

    const handleYearChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        setSelectedYear(e.target.value);
        setSelectedMonth(''); // Reset month when year changes
    };

    const handleMonthChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
        setSelectedMonth(e.target.value);
    };

    if (loading && !data) return <div className="p-8">로딩 중...</div>;
    if (!data) return <div className="p-8">데이터가 없습니다.</div>;

    // Extract subcategories dynamically for chart lines
    // Get all keys from chartData items except 'name' and 'total'
    const subCategories = Array.from(new Set(
        data.chartData.flatMap(item => Object.keys(item).filter(k => k !== 'name' && k !== 'total'))
    ));

    return (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">헌금 통계</h1>
                    <p className="text-gray-500 mt-1">
                        {data.period.type === 'year' ? '연간 추이' :
                            data.period.type === 'month' ? `${data.period.year}년 월간 추이` :
                                `${data.period.year}년 ${data.period.month}월 주간 추이`}
                    </p>
                </div>

                <div className="flex gap-3 bg-white p-2 rounded-lg border shadow-sm">
                    <select
                        value={selectedYear}
                        onChange={handleYearChange}
                        className="form-select text-sm border-gray-300 rounded-md focus:ring-indigo-500 focus:border-indigo-500"
                    >
                        <option value="">전체 연도</option>
                        {data.filterOptions.years.map(y => (
                            <option key={y} value={y}>{y}년</option>
                        ))}
                    </select>

                    <select
                        value={selectedMonth}
                        onChange={handleMonthChange}
                        disabled={!selectedYear}
                        className="form-select text-sm border-gray-300 rounded-md focus:ring-indigo-500 focus:border-indigo-500 disabled:opacity-50"
                    >
                        <option value="">전체 월</option>
                        {Array.from({ length: 12 }, (_, i) => i + 1).map(m => (
                            <option key={m} value={m}>{m}월</option>
                        ))}
                    </select>
                </div>
            </div>

            {/* Summary Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="card">
                    <div className="flex items-center gap-3 mb-2">
                        <div className="p-2 bg-indigo-50 rounded-lg text-indigo-600">
                            <TrendingUp size={20} />
                        </div>
                        <span className="text-sm font-medium text-gray-500">총 헌금액</span>
                    </div>
                    <div className="text-2xl font-bold text-gray-900">{formatKRW(data.summary.total)}</div>
                </div>

                <div className="card">
                    <div className="flex items-center gap-3 mb-2">
                        <div className="p-2 bg-green-50 rounded-lg text-green-600">
                            <Calendar size={20} />
                        </div>
                        <span className="text-sm font-medium text-gray-500">기간 평균</span>
                    </div>
                    <div className="text-2xl font-bold text-gray-900">{formatKRW(Math.round(data.summary.average))}</div>
                    <div className="text-xs text-gray-400 mt-1">
                        {data.period.type === 'year' ? '연평균' :
                            data.period.type === 'month' ? '월평균' : '주평균'}
                    </div>
                </div>

                <div className="card">
                    <div className="flex items-center gap-3 mb-2">
                        <div className="p-2 bg-purple-50 rounded-lg text-purple-600">
                            <Users size={20} />
                        </div>
                        <span className="text-sm font-medium text-gray-500">최다 헌금 항목</span>
                    </div>
                    <div className="text-xl font-bold text-gray-900">
                        {data.tableData.length > 0 ? data.tableData[0].name : '-'}
                    </div>
                    <div className="text-xs text-gray-400 mt-1">
                        {data.tableData.length > 0 ? `${formatKRW(data.tableData[0].value)}` : ''}
                    </div>
                </div>
            </div>

            {/* Charts Row */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Main Trend Chart */}
                <div className="card lg:col-span-2 min-h-[400px]">
                    <h3 className="text-lg font-bold text-gray-900 mb-6">헌금 추이 그래프</h3>
                    <div className="h-[300px] w-full">
                        <ResponsiveContainer width="100%" height="100%">
                            <LineChart data={data.chartData} margin={{ top: 5, right: 30, left: 20, bottom: 5 }}>
                                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#64748B' }} />
                                <YAxis
                                    axisLine={false}
                                    tickLine={false}
                                    tick={{ fontSize: 12, fill: '#64748B' }}
                                    tickFormatter={(value) => `${(value / 10000).toFixed(0)}만`}
                                />
                                <Tooltip
                                    formatter={(value: number | undefined) => formatKRW(value || 0)}
                                    contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)' }}
                                />
                                <Legend />
                                <Line type="monotone" dataKey="total" stroke="#6366f1" strokeWidth={3} dot={{ r: 4 }} activeDot={{ r: 6 }} name="전체 합계" />
                                {subCategories.map((sub, index) => (
                                    <Line
                                        key={sub}
                                        type="monotone"
                                        dataKey={sub}
                                        stroke={COLORS[index % COLORS.length]}
                                        strokeWidth={1.5}
                                        dot={false}
                                        name={sub}
                                    />
                                ))}
                            </LineChart>
                        </ResponsiveContainer>
                    </div>
                </div>

                {/* Subcategory Breakdown Table */}
                <div className="card">
                    <h3 className="text-lg font-bold text-gray-900 mb-4">헌금 종류별 내역</h3>
                    <div className="overflow-x-auto">
                        <table className="w-full text-sm text-left">
                            <thead className="bg-gray-50 text-gray-500 font-medium">
                                <tr>
                                    <th className="px-4 py-3 rounded-l-lg">항목</th>
                                    <th className="px-4 py-3 text-right">금액</th>
                                    <th className="px-4 py-3 text-right rounded-r-lg">비율</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100">
                                {data.tableData.map((row, i) => (
                                    <tr key={i} className="hover:bg-gray-50/50">
                                        <td className="px-4 py-3 font-medium text-gray-900">{row.name}</td>
                                        <td className="px-4 py-3 text-right font-medium">{formatKRW(row.value)}</td>
                                        <td className="px-4 py-3 text-right text-gray-500">
                                            {((row.value / data.summary.total) * 100).toFixed(1)}%
                                        </td>
                                    </tr>
                                ))}
                                {data.tableData.length === 0 && (
                                    <tr>
                                        <td colSpan={3} className="px-4 py-8 text-center text-gray-400">데이터가 없습니다</td>
                                    </tr>
                                )}
                            </tbody>
                            <tfoot className="border-t border-gray-200 font-bold">
                                <tr>
                                    <td className="px-4 py-3">합계</td>
                                    <td className="px-4 py-3 text-right text-indigo-600">{formatKRW(data.summary.total)}</td>
                                    <td className="px-4 py-3 text-right">100%</td>
                                </tr>
                            </tfoot>
                        </table>
                    </div>
                </div>
            </div>
        </div>
    );
}
