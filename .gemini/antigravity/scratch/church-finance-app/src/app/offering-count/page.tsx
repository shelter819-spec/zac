'use client';

import { useState } from 'react';
import { Printer, FileText, Calendar, X } from 'lucide-react';
import { formatKRW } from '@/lib/utils';

interface OfferingItem {
    id: number;
    date: string;
    amount: number;
    donorName: string;
    categoryName: string;
    subCategoryName: string;
    description: string;
    accountName: string;
}

interface OfferingCountData {
    start: string;
    end: string;
    withReceipt: OfferingItem[];
    withoutReceipt: OfferingItem[];
    totalWithReceipt: number;
    totalWithoutReceipt: number;
    grandTotal: number;
    count: number;
}

function formatDateKR(dateStr: string) {
    const d = new Date(dateStr);
    return `${d.getMonth() + 1}/${d.getDate()}`;
}

// Group items by subCategoryName, preserving date order within each group
function groupByCategory(items: OfferingItem[]): { category: string; items: OfferingItem[]; subtotal: number }[] {
    const map = new Map<string, OfferingItem[]>();
    const order: string[] = [];
    for (const item of items) {
        if (!map.has(item.subCategoryName)) {
            map.set(item.subCategoryName, []);
            order.push(item.subCategoryName);
        }
        map.get(item.subCategoryName)!.push(item);
    }
    return order.map(cat => {
        const catItems = map.get(cat)!;
        return { category: cat, items: catItems, subtotal: catItems.reduce((s, i) => s + i.amount, 0) };
    });
}

export default function OfferingCountPage() {
    const today = new Date();
    const [startDate, setStartDate] = useState(
        `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-01`
    );
    const [endDate, setEndDate] = useState(
        today.toISOString().split('T')[0]
    );
    const [data, setData] = useState<OfferingCountData | null>(null);
    const [loading, setLoading] = useState(false);
    const [churchName, setChurchName] = useState('');
    const [counter1, setCounter1] = useState('');
    const [counter2, setCounter2] = useState('');
    const [pastor, setPastor] = useState('');
    const [excludedCategories, setExcludedCategories] = useState<Set<string>>(new Set());

    const fetchData = async () => {
        setLoading(true);
        try {
            const res = await fetch(`/api/offering-count?start=${startDate}&end=${endDate}`);
            const json = await res.json();
            setData(json);
            // Reset exclusions on new query
            setExcludedCategories(new Set());
        } catch (e) {
            console.error('Failed to fetch:', e);
        }
        setLoading(false);
    };

    const handlePrint = () => window.print();

    const toggleExclude = (cat: string) => {
        setExcludedCategories(prev => {
            const next = new Set(prev);
            if (next.has(cat)) next.delete(cat);
            else next.add(cat);
            return next;
        });
    };

    // Filter out excluded categories
    const filterItems = (items: OfferingItem[]) =>
        items.filter(i => !excludedCategories.has(i.subCategoryName));

    // Get all unique categories from data
    const getAllCategories = (): string[] => {
        if (!data) return [];
        const cats = new Set<string>();
        data.withReceipt.forEach(i => cats.add(i.subCategoryName));
        data.withoutReceipt.forEach(i => cats.add(i.subCategoryName));
        return Array.from(cats).sort();
    };

    // Compute filtered data
    const filteredWithReceipt = data ? filterItems(data.withReceipt) : [];
    const filteredWithoutReceipt = data ? filterItems(data.withoutReceipt) : [];
    const filteredTotalWithReceipt = filteredWithReceipt.reduce((s, i) => s + i.amount, 0);
    const filteredTotalWithoutReceipt = filteredWithoutReceipt.reduce((s, i) => s + i.amount, 0);
    const filteredGrandTotal = filteredTotalWithReceipt + filteredTotalWithoutReceipt;
    const filteredCount = filteredWithReceipt.length + filteredWithoutReceipt.length;

    const groupedWithReceipt = groupByCategory(filteredWithReceipt);
    const groupedWithoutReceipt = groupByCategory(filteredWithoutReceipt);

    return (
        <div className="animate-fade-in">
            <style>{`
                @media print {
                    @page { size: A4 portrait; margin: 12mm; }
                    body, html { background: white !important; color: black !important; font-size: 11px !important; }
                    .sidebar, .no-print { display: none !important; }
                    .main-content { padding: 0 !important; margin: 0 !important; }
                    .card { border: 1px solid #ccc !important; box-shadow: none !important; background: white !important; }
                    .print-title { display: block !important; text-align: center; font-size: 18px; font-weight: bold; margin-bottom: 8px; color: black !important; }
                    .print-period { display: block !important; text-align: center; font-size: 13px; margin-bottom: 16px; color: #333 !important; }
                    .offering-grid { display: grid !important; grid-template-columns: 1fr 1fr !important; gap: 12px !important; }
                    .offering-col { break-inside: avoid; }
                    .offering-table th, .offering-table td { border: 1px solid #999 !important; color: black !important; padding: 3px 6px !important; font-size: 10px !important; }
                    .offering-table th { background: #eee !important; }
                    .subtotal-row td { background: #f5f5f5 !important; font-weight: bold !important; }
                    .signature-area { display: flex !important; margin-top: 24px; page-break-inside: avoid; }
                    .sig-box { border-top: 1px solid black; min-width: 120px; text-align: center; padding-top: 4px; margin: 0 16px; font-size: 12px; color: black !important; }
                    .amount-income { color: black !important; -webkit-text-fill-color: black !important; }
                    .church-name-print { display: block !important; text-align: center; font-size: 14px; margin-bottom: 4px; color: #333 !important; }
                }
                @media screen {
                    .print-title, .print-period, .church-name-print { display: none; }
                    .subtotal-row td { background: rgba(108,99,255,0.04); }
                }
            `}</style>

            {/* Screen-only controls */}
            <div className="page-header no-print" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                    <h1 className="page-title">헌금 계수증</h1>
                    <p className="page-subtitle">기간별 헌금 내역을 발급/미발급으로 나누어 인쇄합니다</p>
                </div>
            </div>

            {/* Date Range + Options */}
            <div className="card no-print" style={{ marginBottom: 20, padding: 20 }}>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'flex-end' }}>
                    <div className="form-group" style={{ margin: 0 }}>
                        <label className="form-label">시작일</label>
                        <input type="date" className="form-input" value={startDate}
                            onChange={e => setStartDate(e.target.value)} style={{ width: 160 }} />
                    </div>
                    <div className="form-group" style={{ margin: 0 }}>
                        <label className="form-label">종료일</label>
                        <input type="date" className="form-input" value={endDate}
                            onChange={e => setEndDate(e.target.value)} style={{ width: 160 }} />
                    </div>
                    <button className="btn btn-primary" onClick={fetchData} disabled={loading}
                        style={{ height: 40, display: 'flex', alignItems: 'center', gap: 6 }}>
                        <Calendar size={16} /> {loading ? '조회 중...' : '조회'}
                    </button>
                    {data && (
                        <button className="btn" onClick={handlePrint}
                            style={{
                                height: 40, display: 'flex', alignItems: 'center', gap: 6,
                                background: 'var(--bg-secondary)', border: '1px solid var(--border-color)',
                                color: 'var(--text-primary)', cursor: 'pointer', borderRadius: 8, fontWeight: 600, padding: '8px 14px'
                            }}>
                            <Printer size={16} /> 인쇄하기
                        </button>
                    )}
                </div>
                {data && (
                    <>
                        <div style={{ marginTop: 16, display: 'flex', flexWrap: 'wrap', gap: 16, alignItems: 'flex-end' }}>
                            <div className="form-group" style={{ margin: 0 }}>
                                <label className="form-label">교회명 (인쇄용)</label>
                                <input type="text" className="form-input" value={churchName} placeholder="교회 이름"
                                    onChange={e => setChurchName(e.target.value)} style={{ width: 180 }} />
                            </div>
                            <div className="form-group" style={{ margin: 0 }}>
                                <label className="form-label">계수자 1</label>
                                <input type="text" className="form-input" value={counter1} placeholder="이름"
                                    onChange={e => setCounter1(e.target.value)} style={{ width: 120 }} />
                            </div>
                            <div className="form-group" style={{ margin: 0 }}>
                                <label className="form-label">계수자 2</label>
                                <input type="text" className="form-input" value={counter2} placeholder="이름"
                                    onChange={e => setCounter2(e.target.value)} style={{ width: 120 }} />
                            </div>
                            <div className="form-group" style={{ margin: 0 }}>
                                <label className="form-label">담임목사</label>
                                <input type="text" className="form-input" value={pastor} placeholder="이름"
                                    onChange={e => setPastor(e.target.value)} style={{ width: 120 }} />
                            </div>
                        </div>

                        {/* Category Exclusion Filter */}
                        <div style={{ marginTop: 16, paddingTop: 16, borderTop: '1px solid var(--border-color)' }}>
                            <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8, color: 'var(--text-muted)' }}>
                                명목 필터 (클릭하여 제외/포함)
                            </div>
                            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                                {getAllCategories().map(cat => {
                                    const isExcluded = excludedCategories.has(cat);
                                    return (
                                        <button key={cat} onClick={() => toggleExclude(cat)} style={{
                                            padding: '4px 12px', borderRadius: 16, fontSize: 12, fontWeight: 600,
                                            cursor: 'pointer', transition: 'all 0.15s',
                                            background: isExcluded ? 'rgba(255,82,82,0.08)' : 'rgba(108,99,255,0.08)',
                                            border: `1px solid ${isExcluded ? 'rgba(255,82,82,0.3)' : 'rgba(108,99,255,0.2)'}`,
                                            color: isExcluded ? 'var(--accent-danger)' : 'var(--accent-primary)',
                                            textDecoration: isExcluded ? 'line-through' : 'none',
                                        }}>
                                            {isExcluded && <X size={12} style={{ verticalAlign: 'middle', marginRight: 2 }} />}
                                            {cat}
                                        </button>
                                    );
                                })}
                            </div>
                            {excludedCategories.size > 0 && (
                                <div style={{ fontSize: 11, color: 'var(--accent-danger)', marginTop: 6 }}>
                                    ※ {excludedCategories.size}개 명목 제외됨: {Array.from(excludedCategories).join(', ')}
                                </div>
                            )}
                        </div>
                    </>
                )}
            </div>

            {/* Print-only header */}
            {churchName && <div className="church-name-print">{churchName}</div>}
            <div className="print-title">헌금 계수증</div>
            <div className="print-period">
                기간: {startDate} ~ {endDate}
                {excludedCategories.size > 0 && ` (제외: ${Array.from(excludedCategories).join(', ')})`}
            </div>

            {/* Results */}
            {data && (
                <>
                    {/* Summary Cards (screen only) */}
                    <div className="no-print" style={{ display: 'flex', gap: 16, marginBottom: 20, flexWrap: 'wrap' }}>
                        <div style={{ padding: '12px 20px', background: 'rgba(0,230,118,0.08)', borderRadius: 8, border: '1px solid rgba(0,230,118,0.2)' }}>
                            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>발급요청 건</span>
                            <div style={{ fontSize: 18, fontWeight: 700 }} className="amount-income">{filteredWithReceipt.length}건 / {formatKRW(filteredTotalWithReceipt)}</div>
                        </div>
                        <div style={{ padding: '12px 20px', background: 'rgba(108,99,255,0.08)', borderRadius: 8, border: '1px solid rgba(108,99,255,0.2)' }}>
                            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>미발급 건</span>
                            <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--accent-primary)' }}>{filteredWithoutReceipt.length}건 / {formatKRW(filteredTotalWithoutReceipt)}</div>
                        </div>
                        <div style={{ padding: '12px 20px', background: 'rgba(255,167,38,0.08)', borderRadius: 8, border: '1px solid rgba(255,167,38,0.2)' }}>
                            <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>전체 합계</span>
                            <div style={{ fontSize: 18, fontWeight: 700, color: '#ffa726' }}>{filteredCount}건 / {formatKRW(filteredGrandTotal)}</div>
                        </div>
                    </div>

                    {/* Two-Column Layout */}
                    <div className="offering-grid" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                        {/* Left: Receipt Requested */}
                        <div className="offering-col">
                            <div className="card" style={{ padding: 16 }}>
                                <h3 style={{ fontSize: 14, fontWeight: 700, marginBottom: 12, display: 'flex', alignItems: 'center', gap: 6 }}>
                                    <FileText size={16} style={{ color: 'var(--accent-success)' }} />
                                    영수증 발급 요청 ({filteredWithReceipt.length}건)
                                </h3>
                                <div className="table-container">
                                    <table className="data-table offering-table" style={{ fontSize: 12 }}>
                                        <thead>
                                            <tr>
                                                <th style={{ width: 55 }}>날짜</th>
                                                <th>헌금자</th>
                                                <th>명목</th>
                                                <th style={{ textAlign: 'right' }}>금액</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {groupedWithReceipt.length === 0 && (
                                                <tr><td colSpan={4} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 20 }}>없음</td></tr>
                                            )}
                                            {groupedWithReceipt.map((group) => (
                                                <>
                                                    {group.items.map((item, i) => (
                                                        <tr key={`r-${group.category}-${i}`}>
                                                            <td style={{ fontSize: 11, whiteSpace: 'nowrap' }}>{formatDateKR(item.date)}</td>
                                                            <td style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>{item.donorName}</td>
                                                            <td style={{ fontSize: 11, color: 'var(--text-muted)' }}>{item.subCategoryName}</td>
                                                            <td style={{ textAlign: 'right', fontFamily: 'monospace', fontWeight: 600 }}>{formatKRW(item.amount)}</td>
                                                        </tr>
                                                    ))}
                                                    {groupedWithReceipt.length > 1 && (
                                                        <tr key={`rs-${group.category}`} className="subtotal-row">
                                                            <td colSpan={3} style={{ fontWeight: 700, fontSize: 11, fontStyle: 'italic' }}>
                                                                [{group.category}] 소계 ({group.items.length}건)
                                                            </td>
                                                            <td style={{ textAlign: 'right', fontWeight: 700, fontFamily: 'monospace', fontSize: 12 }}>
                                                                {formatKRW(group.subtotal)}
                                                            </td>
                                                        </tr>
                                                    )}
                                                </>
                                            ))}
                                        </tbody>
                                        <tfoot>
                                            <tr style={{ borderTop: '2px solid var(--border-color)' }}>
                                                <td colSpan={3} style={{ fontWeight: 700 }}>소계</td>
                                                <td style={{ textAlign: 'right', fontWeight: 700, fontFamily: 'monospace' }} className="amount-income">{formatKRW(filteredTotalWithReceipt)}</td>
                                            </tr>
                                        </tfoot>
                                    </table>
                                </div>
                            </div>
                        </div>

                        {/* Right: No Receipt */}
                        <div className="offering-col">
                            <div className="card" style={{ padding: 16 }}>
                                <h3 style={{ fontSize: 14, fontWeight: 700, marginBottom: 12, display: 'flex', alignItems: 'center', gap: 6 }}>
                                    <FileText size={16} style={{ color: 'var(--accent-primary)' }} />
                                    미발급 ({filteredWithoutReceipt.length}건)
                                </h3>
                                <div className="table-container">
                                    <table className="data-table offering-table" style={{ fontSize: 12 }}>
                                        <thead>
                                            <tr>
                                                <th style={{ width: 55 }}>날짜</th>
                                                <th>헌금자</th>
                                                <th>명목</th>
                                                <th style={{ textAlign: 'right' }}>금액</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {groupedWithoutReceipt.length === 0 && (
                                                <tr><td colSpan={4} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 20 }}>없음</td></tr>
                                            )}
                                            {groupedWithoutReceipt.map((group) => (
                                                <>
                                                    {group.items.map((item, i) => (
                                                        <tr key={`n-${group.category}-${i}`}>
                                                            <td style={{ fontSize: 11, whiteSpace: 'nowrap' }}>{formatDateKR(item.date)}</td>
                                                            <td style={{ fontWeight: 600, whiteSpace: 'nowrap' }}>{item.donorName}</td>
                                                            <td style={{ fontSize: 11, color: 'var(--text-muted)' }}>{item.subCategoryName}</td>
                                                            <td style={{ textAlign: 'right', fontFamily: 'monospace', fontWeight: 600 }}>{formatKRW(item.amount)}</td>
                                                        </tr>
                                                    ))}
                                                    {groupedWithoutReceipt.length > 1 && (
                                                        <tr key={`ns-${group.category}`} className="subtotal-row">
                                                            <td colSpan={3} style={{ fontWeight: 700, fontSize: 11, fontStyle: 'italic' }}>
                                                                [{group.category}] 소계 ({group.items.length}건)
                                                            </td>
                                                            <td style={{ textAlign: 'right', fontWeight: 700, fontFamily: 'monospace', fontSize: 12 }}>
                                                                {formatKRW(group.subtotal)}
                                                            </td>
                                                        </tr>
                                                    )}
                                                </>
                                            ))}
                                        </tbody>
                                        <tfoot>
                                            <tr style={{ borderTop: '2px solid var(--border-color)' }}>
                                                <td colSpan={3} style={{ fontWeight: 700 }}>소계</td>
                                                <td style={{ textAlign: 'right', fontWeight: 700, fontFamily: 'monospace' }} className="amount-income">{formatKRW(filteredTotalWithoutReceipt)}</td>
                                            </tr>
                                        </tfoot>
                                    </table>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Grand total + Signatures */}
                    <div className="card" style={{ marginTop: 16, padding: 20 }}>
                        <div style={{ textAlign: 'center', marginBottom: 24 }}>
                            <span style={{ fontSize: 14, fontWeight: 700 }}>전체 합계: </span>
                            <span style={{ fontSize: 18, fontWeight: 700 }} className="amount-income">{formatKRW(filteredGrandTotal)}</span>
                            <span style={{ fontSize: 13, color: 'var(--text-muted)', marginLeft: 8 }}>({filteredCount}건)</span>
                        </div>

                        <div className="signature-area" style={{ display: 'flex', justifyContent: 'center', gap: 48, marginTop: 32 }}>
                            <div style={{ textAlign: 'center' }}>
                                <div style={{ width: 140, borderBottom: '1px solid var(--text-primary)', marginBottom: 6, height: 40 }}></div>
                                <div style={{ fontSize: 13, fontWeight: 600 }}>계수자 {counter1 ? `(${counter1})` : '1'} (인)</div>
                            </div>
                            <div style={{ textAlign: 'center' }}>
                                <div style={{ width: 140, borderBottom: '1px solid var(--text-primary)', marginBottom: 6, height: 40 }}></div>
                                <div style={{ fontSize: 13, fontWeight: 600 }}>계수자 {counter2 ? `(${counter2})` : '2'} (인)</div>
                            </div>
                            <div style={{ textAlign: 'center' }}>
                                <div style={{ width: 140, borderBottom: '1px solid var(--text-primary)', marginBottom: 6, height: 40 }}></div>
                                <div style={{ fontSize: 13, fontWeight: 600 }}>담임목사 {pastor ? `(${pastor})` : ''} (인)</div>
                            </div>
                        </div>

                        <div style={{ textAlign: 'center', marginTop: 24, fontSize: 12, color: 'var(--text-muted)' }}>
                            작성일: {new Date().getFullYear()}년 {new Date().getMonth() + 1}월 {new Date().getDate()}일
                        </div>
                    </div>
                </>
            )}

            {!data && !loading && (
                <div className="card">
                    <div className="empty-state">
                        <div className="empty-state-text">
                            <Calendar size={32} style={{ marginBottom: 8, opacity: 0.4 }} /><br />
                            기간을 설정하고 조회 버튼을 눌러주세요
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
