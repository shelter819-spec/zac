'use client';

import { useEffect, useState, useCallback } from 'react';
import { ChevronLeft, ChevronRight, Save, TrendingUp, TrendingDown, Printer } from 'lucide-react';
import { formatKRW, formatMonthYear, formatFiscalMonthLabel, getMonthRange } from '@/lib/utils';
import {
    BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell,
} from 'recharts';

const CATEGORY_ORDER = ['예배', '선교', '친교', '사역', '행정', '헌금'];

interface AccountSummary {
    income: number;
    expense: number;
    carryover: number;
    balance: number;
}

interface BreakdownItem {
    name: string;
    byAccount: Record<string, number>;
    total: number;
}

interface CategoryBreakdown {
    name: string;
    items: BreakdownItem[];
    totals: Record<string, number>;
    total: number;
}

interface TrendItem {
    label: string;
    month: number;
    year: number;
    accounts: Record<string, { income: number; expense: number; balance: number }>;
}

interface NoteData {
    income: number;
    expense: number;
    content: string;
}

interface SummaryData {
    month: { year: number; month: number };
    accounts: string[];
    accountSummary: Record<string, AccountSummary>;
    incomeBreakdown: CategoryBreakdown[];
    expenseBreakdown: CategoryBreakdown[];
    trend: TrendItem[];
    notes: Record<string, NoteData>;
}

export default function SummaryPage() {
    const [data, setData] = useState<SummaryData | null>(null);
    const [currentDate, setCurrentDate] = useState(new Date());
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [toast, setToast] = useState<{ msg: string; type: string } | null>(null);

    const [churchNote, setChurchNote] = useState({ income: '', expense: '', content: '' });
    const [chaplaincyNote, setChaplaincyNote] = useState({ income: '', expense: '', content: '' });
    const [reportMemo, setReportMemo] = useState('');

    // Church info for print header
    const [churchInfo, setChurchInfo] = useState({ name: '', representative: '', address: '', phone: '' });

    const formatNum = (num: number) => Math.round(num).toLocaleString();

    const showToast = (msg: string, type: string) => {
        setToast({ msg, type });
        setTimeout(() => setToast(null), 3000);
    };

    const fetchData = useCallback(async () => {
        setLoading(true);
        const monthStr = `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, '0')}`;
        const res = await fetch(`/api/summary?month=${monthStr}&months=6`);
        const json = await res.json();
        setData(json);
        const cn = json.notes?.church || { income: 0, expense: 0, content: '' };
        const cpn = json.notes?.chaplaincy || { income: 0, expense: 0, content: '' };
        const rn = json.notes?.report || { content: '' };
        setChurchNote({ income: cn.income ? String(cn.income) : '', expense: cn.expense ? String(cn.expense) : '', content: cn.content });
        setChaplaincyNote({ income: cpn.income ? String(cpn.income) : '', expense: cpn.expense ? String(cpn.expense) : '', content: cpn.content });
        setReportMemo(rn.content || '');
        setLoading(false);
    }, [currentDate]);

    useEffect(() => { fetchData(); }, [fetchData]);

    // Fetch church info for print header
    useEffect(() => {
        fetch('/api/church-info').then(r => r.json()).then(info => {
            setChurchInfo({ name: info.name || '', representative: info.representative || '', address: info.address || '', phone: info.phone || '' });
        }).catch(() => { });
    }, []);

    const changeMonth = (delta: number) => {
        setCurrentDate(prev => {
            const d = new Date(prev);
            d.setMonth(d.getMonth() + delta);
            return d;
        });
    };

    const saveNotes = async () => {
        if (!data) return;
        setSaving(true);
        const { year, month } = data.month;
        try {
            await Promise.all([
                fetch('/api/notes', {
                    method: 'POST', headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ year, month, type: 'church', income: parseInt(churchNote.income) || 0, expense: parseInt(churchNote.expense) || 0, content: churchNote.content }),
                }),
                fetch('/api/notes', {
                    method: 'POST', headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ year, month, type: 'chaplaincy', income: parseInt(chaplaincyNote.income) || 0, expense: parseInt(chaplaincyNote.expense) || 0, content: chaplaincyNote.content }),
                }),
                fetch('/api/notes', {
                    method: 'POST', headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ year, month, type: 'report', income: 0, expense: 0, content: reportMemo }),
                }),
            ]);
            showToast('저장되었습니다', 'success');
        } catch {
            showToast('저장에 실패했습니다', 'error');
        }
        setSaving(false);
    };

    if (loading || !data) {
        return (
            <div className="animate-fade-in">
                <div className="page-header">
                    <h1 className="page-title">재무 현황</h1>
                    <p className="page-subtitle">로딩 중...</p>
                </div>
            </div>
        );
    }

    const { accounts, accountSummary, incomeBreakdown, expenseBreakdown } = data;

    // Helper to sort categories
    const sortCats = (cats: CategoryBreakdown[]) => {
        return [...cats].sort((a, b) => {
            const idxA = CATEGORY_ORDER.indexOf(a.name);
            const idxB = CATEGORY_ORDER.indexOf(b.name);
            if (idxA !== -1 && idxB !== -1) return idxA - idxB;
            if (idxA !== -1) return -1;
            if (idxB !== -1) return 1;
            return 0;
        });
    };

    const sortedIncome = sortCats(incomeBreakdown);
    const sortedExpense = sortCats(expenseBreakdown);
    const year = data.month.year;
    const month = data.month.month;

    const churchAcc = accounts.find(a => a.includes('교회'));
    const chaplaincyAcc = accounts.find(a => a.includes('교목'));
    const churchSummary = churchAcc ? accountSummary[churchAcc] : null;
    const chaplaincySummary = chaplaincyAcc ? accountSummary[chaplaincyAcc] : null;

    // Process Income Breakdown to include Carryover
    const modifiedIncomeBreakdown = sortedIncome.map(cat => ({
        ...cat, items: [...cat.items], totals: { ...cat.totals }
    }));

    // Calculate carryover totals
    const carryoverTotals: Record<string, number> = {};
    let totalCarryover = 0;
    accounts.forEach(acc => {
        const val = accountSummary[acc]?.carryover || 0;
        carryoverTotals[acc] = val;
        totalCarryover += val;
    });

    // If there's any carryover, add it to '기타' category
    if (totalCarryover !== 0 || Object.values(carryoverTotals).some(v => v !== 0)) {
        let otherCat = modifiedIncomeBreakdown.find(c => c.name === '기타');
        if (!otherCat) {
            otherCat = { name: '기타', items: [], totals: {}, total: 0 };
            modifiedIncomeBreakdown.push(otherCat);
        }

        // Add '전월 이월' item
        otherCat.items.unshift({
            name: '전월 이월',
            byAccount: carryoverTotals,
            total: totalCarryover
        });

        // Update totals
        accounts.forEach(acc => {
            otherCat!.totals[acc] = (otherCat!.totals[acc] || 0) + (carryoverTotals[acc] || 0);
        });
        otherCat.total += totalCarryover;
    }

    const churchNoteBalance = (churchSummary?.balance || 0) + (parseInt(churchNote.income) || 0) - (parseInt(churchNote.expense) || 0);
    const chaplaincyNoteBalance = (chaplaincySummary?.balance || 0) + (parseInt(chaplaincyNote.income) || 0) - (parseInt(chaplaincyNote.expense) || 0);

    const { start, end } = getMonthRange(year, month);
    const dateRangeLabel = `${String(start.getMonth() + 1).padStart(2, '0')}/${String(start.getDate()).padStart(2, '0')}~${String(end.getMonth() + 1).padStart(2, '0')}/${String(end.getDate()).padStart(2, '0')}`;

    // Account card with chart (original pretty dark style)
    function renderAccountCard(accName: string | undefined, summary: AccountSummary | null) {
        if (!accName || !summary) return null;
        const change = summary.income - summary.expense;
        const changePercent = summary.carryover !== 0 ? Math.round((change / Math.abs(summary.carryover)) * 100) : 0;
        const isPositive = change >= 0;
        const balanceData = [
            { name: '이월금', value: summary.carryover },
            { name: '잔고', value: summary.balance },
        ];
        const balanceColors = ['#3d5a80', '#ee6c4d'];
        const incExpMax = Math.max(summary.income, summary.expense, 1);
        const maxChartVal = Math.max(...balanceData.map(d => Math.abs(d.value)), 1);

        return (
            <div className="card print-card" style={{ padding: 0, overflow: 'hidden' }}>
                {/* Account label */}
                <div className="acct-label-bar" style={{
                    background: 'linear-gradient(135deg, rgba(99,102,241,0.15), rgba(99,102,241,0.05))',
                    padding: '10px 16px', textAlign: 'center',
                    fontWeight: 700, fontSize: 17, color: 'var(--accent-primary)',
                    borderBottom: '1px solid var(--border-color)',
                }}>
                    {accName} 계정 <span style={{ fontSize: 13, fontWeight: 400, color: 'var(--text-muted)' }}>(단위: 원)</span>
                </div>
                {/* Card body: change info + chart */}
                <div style={{
                    display: 'flex', justifyContent: 'center', alignItems: 'center',
                    padding: '14px 18px', gap: 40
                }}>
                    {/* Left: Change info */}
                    <div>
                        <div style={{
                            display: 'flex', alignItems: 'center', gap: 5,
                            color: isPositive ? '#00e676' : '#ff5252',
                            fontSize: 26, fontWeight: 700, marginBottom: 4,
                        }}>
                            {isPositive ? <TrendingUp size={20} /> : <TrendingDown size={20} />}
                            {changePercent >= 0 ? '+' : ''}{changePercent}%
                        </div>
                        <div style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 3 }}>
                            총 예금액 {isPositive ? '증가' : '감소'}
                        </div>
                        <div style={{ fontSize: 17, fontWeight: 700, color: isPositive ? '#00e676' : '#ff5252' }}>
                            {formatNum(Math.abs(change))}
                        </div>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 3 }}>
                            이번 달 {isPositive ? '실수입' : '소비한'} 금액
                        </div>
                    </div>
                    {/* Right: Chart */}
                    <div className="chart-wrapper" style={{ flex: 1, maxWidth: '300px' }}>
                        <ResponsiveContainer width="100%" height={120}>
                            <BarChart data={balanceData} margin={{ top: 2, right: 10, left: 10, bottom: 0 }}>
                                <XAxis
                                    dataKey="name"
                                    tick={({ x, y, payload, index }) => {
                                        const dataDetails = balanceData[index];
                                        return (
                                            <g transform={`translate(${x},${y})`}>
                                                <text x={0} y={0} dy={16} textAnchor="middle" fill="var(--text-muted)" fontSize={13}>
                                                    {payload.value}
                                                </text>
                                                <text x={0} y={0} dy={34} textAnchor="middle"
                                                    fill={index === 0 ? "var(--text-secondary)" : "#ee6c4d"}
                                                    fontWeight={600} fontSize={13}>
                                                    {formatNum(dataDetails.value)}
                                                </text>
                                            </g>
                                        );
                                    }}
                                    interval={0}
                                    height={50}
                                    axisLine={false}
                                    tickLine={false}
                                    padding={{ left: 40, right: 40 }}
                                />
                                <YAxis hide />
                                <Tooltip
                                    cursor={{ fill: 'transparent' }}
                                    contentStyle={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: 6, fontSize: 13 }}
                                    formatter={(value: number | string | undefined) => formatNum(Number(value || 0))}
                                />
                                <Bar dataKey="value" radius={[4, 4, 0, 0]} maxBarSize={55}>
                                    {balanceData.map((_, i) => (
                                        <Cell key={i} fill={balanceColors[i]} />
                                    ))}
                                </Bar>
                            </BarChart>
                        </ResponsiveContainer>
                    </div>
                    {/* Right: Chart (Print only - Simple HTML/CSS) */}
                    <div className="print-only-chart" style={{ display: 'none', width: '100%' }}>
                        <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-around', height: '100px', paddingTop: '10px' }}>
                            {balanceData.map((d, i) => (
                                <div key={i} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', height: '100%' }}>
                                    <div style={{
                                        width: '40px',
                                        height: `${(Math.abs(d.value) / maxChartVal) * 70}px`,
                                        background: balanceColors[i],
                                        borderRadius: '4px 4px 0 0',
                                        minHeight: '2px'
                                    }}></div>
                                    <div style={{ fontSize: '10px', marginTop: '4px', color: '#555' }}>{d.name}</div>
                                    <div style={{ fontSize: '11px', fontWeight: 'bold' }}>{formatNum(d.value)}</div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
                {/* Bottom: Income/Expense row */}
                <div style={{
                    display: 'grid', gridTemplateColumns: '1fr 1fr',
                    borderTop: '1px solid var(--border-color)', fontSize: 15,
                }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, padding: '8px 12px' }}>
                        <span style={{ fontWeight: 600, color: 'var(--text-secondary)' }}>수입</span>
                        <span style={{ fontWeight: 700 }}>{formatNum(summary.income)}</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, padding: '8px 12px', borderLeft: '1px solid var(--border-color)' }}>
                        <span style={{ fontWeight: 600, color: 'var(--text-secondary)' }}>지출</span>
                        <span style={{ fontWeight: 700 }}>{formatNum(summary.expense)}</span>
                    </div>
                </div>
            </div>
        );
    }

    // Breakdown table: 항/목 two-column structure (from Google Sheets reference)
    function renderBreakdownTable(type: 'expense' | 'income', breakdown: CategoryBreakdown[]) {
        const isExpense = type === 'expense';
        const label = isExpense ? '지출 내역' : '수입 내역';
        const accentColor = isExpense ? '#5c6bc0' : '#ef6c00';
        const totalByAccount: Record<string, number> = {};
        let grandTotal = 0;
        accounts.forEach(a => { totalByAccount[a] = 0; });
        breakdown.forEach(cat => {
            accounts.forEach(a => { totalByAccount[a] += (cat.totals[a] || 0); });
            grandTotal += cat.total;
        });

        return (
            <div className="card print-card" style={{ padding: 0, overflow: 'hidden' }}>
                {/* Table header bar */}
                <div style={{
                    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                    padding: '10px 16px',
                    background: isExpense
                        ? 'linear-gradient(135deg, #e8eaf6 0%, #c5cae9 100%)' // Indigo-ish for expense
                        : 'linear-gradient(135deg, #fff3e0 0%, #ffe0b2 100%)', // Orange-ish for income
                    borderBottom: `2px solid ${accentColor}`,
                    color: accentColor,
                    WebkitPrintColorAdjust: 'exact',
                    printColorAdjust: 'exact',
                }}>
                    <div>
                        <span style={{ fontWeight: 700, fontSize: 20, color: accentColor }}>{label}</span>
                        <span style={{ fontSize: 13, fontWeight: 400, color: 'var(--text-muted)', marginLeft: 6 }}>(단위: 원)</span>
                    </div>
                </div>
                <div style={{ overflowX: 'auto' }}>
                    <table className="report-table" style={{ width: '100%', borderCollapse: 'collapse', fontSize: 17 }}>
                        <thead>
                            <tr>
                                <th style={{ padding: '8px 10px', fontWeight: 700, textAlign: 'center', borderBottom: `2px solid ${accentColor}`, borderRight: '1px solid #e2e8f0', width: 60, background: isExpense ? '#e8eaf6' : '#fff3e0', color: accentColor }}>항</th>
                                <th style={{ padding: '8px 10px', fontWeight: 700, textAlign: 'center', borderBottom: `2px solid ${accentColor}`, borderRight: '1px solid #e2e8f0', background: isExpense ? '#e8eaf6' : '#fff3e0', color: accentColor }}>목</th>
                                {accounts.map(a => (
                                    <th key={a} style={{ padding: '8px 10px', fontWeight: 700, textAlign: 'center', borderBottom: `2px solid ${accentColor}`, borderRight: '1px solid #e2e8f0', background: isExpense ? '#e8eaf6' : '#fff3e0', color: accentColor }}>{a}</th>
                                ))}
                                <th style={{ padding: '8px 10px', fontWeight: 700, textAlign: 'center', borderBottom: `2px solid ${accentColor}`, background: isExpense ? '#e8eaf6' : '#fff3e0', color: accentColor }}>합계</th>
                            </tr>
                        </thead>
                        <tbody>
                            {breakdown.map(cat => (
                                cat.items.map((item, idx) => (
                                    <tr key={`${cat.name}-${item.name}`} style={{ borderBottom: '1px solid var(--border-color)' }}>
                                        {idx === 0 && (
                                            <td rowSpan={cat.items.length} style={{
                                                padding: '6px 8px', fontWeight: 600, textAlign: 'center',
                                                verticalAlign: 'middle', borderRight: '1px solid var(--border-color)',
                                                color: accentColor, fontSize: 14,
                                            }}>
                                                {cat.name}
                                            </td>
                                        )}
                                        <td style={{ padding: '6px 10px', textAlign: 'center', borderRight: '1px solid var(--border-color)', fontSize: 14 }}>
                                            {item.name}
                                        </td>
                                        {accounts.map(a => (
                                            <td key={a} style={{
                                                padding: '6px 10px', textAlign: 'center', borderRight: '1px solid var(--border-color)',
                                                color: item.byAccount[a] ? 'var(--text-primary)' : 'var(--text-muted)',
                                            }}>
                                                {item.byAccount[a] ? formatNum(item.byAccount[a]) : '0'}
                                            </td>
                                        ))}
                                        <td style={{ padding: '6px 10px', textAlign: 'center', fontWeight: 500 }}>
                                            {formatNum(item.total)}
                                        </td>
                                    </tr>
                                ))
                            ))}
                            {/* Total row */}
                            <tr className="total-row" style={{ borderTop: '2px solid var(--border-color)' }}>
                                <td colSpan={2} style={{ padding: '8px 10px', fontWeight: 700, textAlign: 'center', borderRight: '1px solid #e2e8f0', color: accentColor, fontSize: 17, background: isExpense ? '#e8eaf6' : '#fff3e0' }}>
                                    {isExpense ? '지출' : '수입'} 합계
                                </td>
                                {accounts.map(a => (
                                    <td key={a} style={{ padding: '8px 10px', fontWeight: 700, textAlign: 'center', borderRight: '1px solid var(--border-color)', color: accentColor, fontSize: 17 }}>
                                        {formatNum(totalByAccount[a])}
                                    </td>
                                ))}
                                <td style={{ padding: '8px 10px', fontWeight: 700, textAlign: 'center', color: accentColor, fontSize: 17 }}>
                                    {formatNum(grandTotal)}
                                </td>
                            </tr>
                        </tbody>
                    </table>
                </div >
            </div >
        );
    }

    return (
        <div className="animate-fade-in summary-print-area">
            {/* Print styles */}
            <style>{`
                @media print {
                    @page { size: A4 portrait; margin: 4mm; }
                    body, html {
                        background-color: white !important;
                        color: black;
                        -webkit-print-color-adjust: exact !important;
                        print-color-adjust: exact !important;
                        font-size: 8px !important;
                    }
                    .sidebar, .month-selector, .month-btn, .btn, .no-print,
                    .main-content > *:not(.summary-print-area) { display: none !important; }
                    .main-content { padding: 0 !important; margin: 0 !important; overflow: visible !important; }
                    .summary-print-area {
                        padding: 0 !important; margin: 0 !important;
                        width: 100% !important; max-width: 100% !important;
                        font-size: 8px !important;
                    }
                    .summary-print-area .card, .summary-print-area .print-card {
                        background-color: white !important;
                        color: black;
                        box-shadow: none !important;
                        border: 1px solid #aaa !important;
                        break-inside: avoid;
                    }
                    .summary-print-area * {
                        border-color: #ddd !important;
                    }
                    .summary-print-area svg { overflow: visible !important; }
                    .summary-print-area .chart-wrapper { display: none !important; }
                    .summary-print-area .print-only-chart { display: block !important; }
                    .summary-print-area .acct-label-bar {
                        background: linear-gradient(135deg, #f0f4ff 0%, #e0e7ff 100%) !important;
                        color: #3d5a80 !important;
                        border-bottom: 1px solid #c7d2fe !important;
                        -webkit-print-color-adjust: exact !important;
                        print-color-adjust: exact !important;
                    }
                    .summary-print-area h1 { font-size: 12px !important; }
                    .summary-print-area .print-grid { gap: 8px !important; }
                    .summary-print-area .total-row td {
                        background-color: #f0f0f0 !important;
                        color: #000 !important;
                        font-weight: 800 !important;
                    }
                    .summary-print-area input,
                    .summary-print-area .form-input {
                        background: white !important;
                        color: black !important;
                        border: 1px solid #ccc !important;
                        box-shadow: none !important;
                    }
                    .summary-print-area table { font-size: 8px !important; }
                    .summary-print-area table th,
                    .summary-print-area table td {
                        padding: 3px 4px !important;
                        white-space: nowrap !important;
                        color: #000 !important;
                    }
                    .summary-print-area .acct-cards { gap: 8px !important; margin-bottom: 8px !important; }
                    .summary-print-area .acct-cards .card {
                        padding: 0 !important;
                        min-height: 100px !important;
                        overflow: visible !important;
                    }
                    .summary-print-area .acct-cards .card .recharts-wrapper {
                        min-height: 60px !important;
                    }
                    .summary-print-area .acct-cards .card .acct-label-bar {
                        padding: 4px 8px !important;
                        font-size: 10px !important;
                    }
                    .summary-print-area .acct-cards .card > div:nth-child(2) {
                        padding: 4px 8px !important;
                    }
                    .summary-print-area .notes-section table { font-size: 8px !important; }
                    .summary-print-area .amount-income,
                    .summary-print-area span[style*="color"] {
                        color: #000 !important; 
                        -webkit-text-fill-color: #000 !important;
                    }
                    .summary-print-area .print-report-header {
                        display: block !important;
                        margin-bottom: 8px !important;
                        padding-bottom: 8px !important;
                    }
                    .summary-print-area .print-approval-section {
                        display: block !important;
                    }
                    .summary-print-area .report-memo-section {
                        display: none !important;
                    }
                }
            `}</style>

            {/* ===== PRINT-ONLY REPORT HEADER ===== */}
            <div className="print-report-header" style={{ display: 'none', textAlign: 'center', marginBottom: 20, paddingBottom: 16, borderBottom: '3px double #333' }}>
                <h1 style={{ fontSize: 28, fontWeight: 800, margin: 0, letterSpacing: '4px', color: '#000' }}>수지결산서</h1>
                {churchInfo.name && <h2 style={{ fontSize: 18, fontWeight: 700, margin: '8px 0 4px', color: '#333' }}>{churchInfo.name}</h2>}
                <p style={{ fontSize: 13, color: '#555', margin: '4px 0' }}>
                    회계기간: {formatFiscalMonthLabel(year, month)} ({dateRangeLabel})
                </p>
                <p style={{ fontSize: 12, color: '#777', margin: '2px 0' }}>
                    작성일: {new Date().getFullYear()}년 {String(new Date().getMonth() + 1).padStart(2, '0')}월 {String(new Date().getDate()).padStart(2, '0')}일
                </p>
            </div>

            {/* ===== HEADER ===== */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 }}>
                <div>
                    <h1 style={{ fontSize: 24, fontWeight: 700, margin: 0, color: 'var(--text-primary)' }}>재무 현황</h1>
                    <p style={{ fontSize: 15, color: 'var(--text-muted)', margin: '4px 0 0' }}>
                        {formatFiscalMonthLabel(currentDate.getFullYear(), currentDate.getMonth() + 1)}
                        <span style={{ marginLeft: 8, fontSize: 14, color: 'var(--text-muted)' }}>({dateRangeLabel})</span>
                    </p>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
                    <div style={{ textAlign: 'right', fontSize: 14 }}>
                        <div><span style={{ color: 'var(--text-muted)' }}>교회 이월: </span><span style={{ fontWeight: 700 }}>{formatNum(churchSummary?.carryover || 0)}</span></div>
                        <div><span style={{ color: 'var(--text-muted)' }}>교목실 이월: </span><span style={{ fontWeight: 700 }}>{formatNum(chaplaincySummary?.carryover || 0)}</span></div>
                    </div>
                    <div className="no-print" style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <button className="btn" onClick={() => window.print()} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '8px 14px', background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: 8, color: 'var(--text-primary)', cursor: 'pointer', fontWeight: 600 }}>
                            <Printer size={18} />
                            인쇄하기
                        </button>
                        <div className="month-selector">
                            <button className="month-btn" onClick={() => changeMonth(-1)}><ChevronLeft size={20} /></button>
                            <span className="month-label" style={{ fontSize: 17 }}>{formatMonthYear(currentDate)}</span>
                            <button className="month-btn" onClick={() => changeMonth(1)}><ChevronRight size={20} /></button>
                        </div>
                    </div>
                </div>
            </div>

            {/* ===== ACCOUNT CARDS ===== */}
            <div className="acct-cards" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 16 }}>
                {renderAccountCard(churchAcc, churchSummary)}
                {renderAccountCard(chaplaincyAcc, chaplaincySummary)}
            </div>

            {/* ===== TABLES: 지출(left) | 수입+추가현황(right) ===== */}
            <div className="print-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, alignItems: 'start' }}>
                {/* Left: 지출 */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                    {renderBreakdownTable('expense', sortedExpense)}
                </div>

                {/* Right: 수입 + 추가 재무 현황 + 결재란 */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
                    {renderBreakdownTable('income', modifiedIncomeBreakdown)}

                    {/* 추가 재무 현황 */}
                    <div className="card print-card notes-section" style={{ padding: 0, overflow: 'hidden' }}>
                        <div style={{
                            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                            padding: '10px 16px',
                            background: 'linear-gradient(135deg, #fff8e1 0%, #ffecb3 100%)',
                            borderBottom: '2px solid #ffc107',
                            WebkitPrintColorAdjust: 'exact',
                            printColorAdjust: 'exact',
                        }}>
                            <span style={{ fontWeight: 700, fontSize: 19, color: '#ffc107' }}>
                                추가 재무 현황 ({String(end.getMonth() + 1).padStart(2, '0')}.{String(end.getDate()).padStart(2, '0')}~현재)
                            </span>
                            <button className="btn btn-primary no-print" onClick={saveNotes} disabled={saving} style={{ fontSize: 14, padding: '6px 14px' }}>
                                <Save size={14} />
                                {saving ? '저장 중...' : '저장'}
                            </button>
                        </div>
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 17 }}>
                            <thead>
                                <tr>
                                    <th style={{ padding: '8px 10px', borderBottom: '1px solid var(--border-color)', borderRight: '1px solid var(--border-color)', width: 65 }}></th>
                                    <th style={{ padding: '8px 10px', borderBottom: '1px solid var(--border-color)', borderRight: '1px solid var(--border-color)', textAlign: 'center', fontWeight: 600 }}>수입</th>
                                    <th style={{ padding: '8px 10px', borderBottom: '1px solid var(--border-color)', borderRight: '1px solid var(--border-color)', textAlign: 'center', fontWeight: 600 }}>지출</th>
                                    <th style={{ padding: '8px 10px', borderBottom: '1px solid var(--border-color)', borderRight: '1px solid var(--border-color)', textAlign: 'center', fontWeight: 600 }}>현재 잔액</th>
                                    <th style={{ padding: '8px 10px', borderBottom: '1px solid var(--border-color)', textAlign: 'center', fontWeight: 600 }}>비고</th>
                                </tr>
                            </thead>
                            <tbody>
                                {/* Church */}
                                <tr style={{ borderBottom: '1px solid var(--border-color)' }}>
                                    <td style={{ padding: '8px 10px', fontWeight: 600, fontSize: 15, color: 'var(--accent-primary)', textAlign: 'center', borderRight: '1px solid var(--border-color)' }}>
                                        {churchAcc || '교회'}
                                    </td>
                                    <td style={{ padding: '4px 6px', borderRight: '1px solid var(--border-color)' }}>
                                        <input type="number" className="form-input" placeholder="0" value={churchNote.income}
                                            onChange={e => setChurchNote(p => ({ ...p, income: e.target.value }))} style={{ width: '100%', fontSize: 16, padding: '5px 8px' }} />
                                    </td>
                                    <td style={{ padding: '4px 6px', borderRight: '1px solid var(--border-color)' }}>
                                        <input type="number" className="form-input" placeholder="0" value={churchNote.expense}
                                            onChange={e => setChurchNote(p => ({ ...p, expense: e.target.value }))} style={{ width: '100%', fontSize: 16, padding: '5px 8px' }} />
                                    </td>
                                    <td style={{ padding: '8px 10px', fontWeight: 700, fontSize: 17, textAlign: 'right', color: churchNoteBalance >= 0 ? '#00e676' : '#ff5252', borderRight: '1px solid var(--border-color)' }}>
                                        {formatNum(churchNoteBalance)}
                                    </td>
                                    <td style={{ padding: '4px 6px' }}>
                                        <input type="text" className="form-input" placeholder="" value={churchNote.content}
                                            onChange={e => setChurchNote(p => ({ ...p, content: e.target.value }))} style={{ width: '100%', fontSize: 16, padding: '5px 8px' }} />
                                    </td>
                                </tr>
                                {/* Chaplaincy */}
                                <tr>
                                    <td style={{ padding: '8px 10px', fontWeight: 600, fontSize: 15, color: 'var(--accent-primary)', textAlign: 'center', borderRight: '1px solid var(--border-color)' }}>
                                        {chaplaincyAcc || '교목실'}
                                    </td>
                                    <td style={{ padding: '4px 6px', borderRight: '1px solid var(--border-color)' }}>
                                        <input type="number" className="form-input" placeholder="0" value={chaplaincyNote.income}
                                            onChange={e => setChaplaincyNote(p => ({ ...p, income: e.target.value }))} style={{ width: '100%', fontSize: 16, padding: '5px 8px' }} />
                                    </td>
                                    <td style={{ padding: '4px 6px', borderRight: '1px solid var(--border-color)' }}>
                                        <input type="number" className="form-input" placeholder="0" value={chaplaincyNote.expense}
                                            onChange={e => setChaplaincyNote(p => ({ ...p, expense: e.target.value }))} style={{ width: '100%', fontSize: 16, padding: '5px 8px' }} />
                                    </td>
                                    <td style={{ padding: '8px 10px', fontWeight: 700, fontSize: 17, textAlign: 'right', color: chaplaincyNoteBalance >= 0 ? '#00e676' : '#ff5252', borderRight: '1px solid var(--border-color)' }}>
                                        {formatNum(chaplaincyNoteBalance)}
                                    </td>
                                    <td style={{ padding: '4px 6px' }}>
                                        <input type="text" className="form-input" placeholder="" value={chaplaincyNote.content}
                                            onChange={e => setChaplaincyNote(p => ({ ...p, content: e.target.value }))} style={{ width: '100%', fontSize: 16, padding: '5px 8px' }} />
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>

                    {/* 결재란 - 추가 재무 현황 바로 아래 (인쇄 시에만 표시) */}
                    <div className="print-approval-section" style={{ display: 'none' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                            <thead>
                                <tr>
                                    <th style={{ padding: '6px 12px', border: '1px solid #333', background: '#f5f5f5', fontWeight: 700, width: '33%' }}>작성</th>
                                    <th style={{ padding: '6px 12px', border: '1px solid #333', background: '#f5f5f5', fontWeight: 700, width: '33%' }}>검토</th>
                                    <th style={{ padding: '6px 12px', border: '1px solid #333', background: '#f5f5f5', fontWeight: 700, width: '33%' }}>승인</th>
                                </tr>
                            </thead>
                            <tbody>
                                <tr>
                                    <td style={{ padding: '20px 12px', border: '1px solid #333', height: 40, textAlign: 'center', verticalAlign: 'bottom' }}></td>
                                    <td style={{ padding: '20px 12px', border: '1px solid #333', height: 40, textAlign: 'center', verticalAlign: 'bottom' }}></td>
                                    <td style={{ padding: '20px 12px', border: '1px solid #333', height: 40, textAlign: 'center', verticalAlign: 'bottom' }}>
                                        {churchInfo.representative || ''}
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                </div>
            </div>



            {toast && <div className={`toast ${toast.type}`}>{toast.msg}</div>}
        </div>
    );
}
