'use client';

import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Receipt, FileText, Printer, Download, Users, ToggleLeft, ToggleRight } from 'lucide-react';
import { formatKRW } from '@/lib/utils';

interface MemberReceipt {
    memberId: number | null;
    name: string;
    residentNumber: string;
    address: string;
    monthly: { [month: number]: number };
    total: number;
}

interface ReceiptData {
    year: number;
    members: MemberReceipt[];
}

interface FamilyGroup {
    familyGroupId: number;
    representative: { id: number; name: string };
    members: { id: number; name: string }[];
}

const MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

export default function DonationReceiptsPage() {
    const [year, setYear] = useState(new Date().getFullYear());
    const [selectedMonth, setSelectedMonth] = useState<number | null>(null);
    const [data, setData] = useState<ReceiptData | null>(null);
    const [loading, setLoading] = useState(true);
    const [familyGroups, setFamilyGroups] = useState<FamilyGroup[]>([]);
    const [grouped, setGrouped] = useState(false);
    const [toast, setToast] = useState<{ msg: string; type: string } | null>(null);

    const showToast = (msg: string, type: string) => {
        setToast({ msg, type });
        setTimeout(() => setToast(null), 3000);
    };

    const fetchData = async () => {
        setLoading(true);
        const res = await fetch(`/api/donation-receipts?year=${year}`);
        const json = await res.json();
        setData(json);
        setLoading(false);
    };

    const fetchFamilyGroups = async () => {
        try {
            const res = await fetch('/api/members/family-group');
            const json = await res.json();
            setFamilyGroups(json);
        } catch { /* ignore */ }
    };

    useEffect(() => { fetchData(); fetchFamilyGroups(); }, [year]);

    // Apply family grouping
    const getDisplayMembers = (): MemberReceipt[] => {
        if (!data) return [];
        if (!grouped || familyGroups.length === 0) return data.members;

        // Build a map: memberId -> familyGroupId
        const memberToGroup = new Map<number, number>();
        familyGroups.forEach(g => {
            g.members.forEach(m => memberToGroup.set(m.id, g.familyGroupId));
        });

        // Group members by family
        const groupedMap = new Map<string, MemberReceipt>();
        for (const m of data.members) {
            let key: string;
            if (m.memberId && memberToGroup.has(m.memberId)) {
                const gid = memberToGroup.get(m.memberId)!;
                key = `family_${gid}`;
                if (!groupedMap.has(key)) {
                    const rep = familyGroups.find(g => g.familyGroupId === gid);
                    groupedMap.set(key, {
                        memberId: gid,
                        name: rep ? `${rep.representative.name} 가족` : m.name,
                        residentNumber: m.residentNumber,
                        address: m.address,
                        monthly: { ...m.monthly },
                        total: m.total,
                    });
                } else {
                    const existing = groupedMap.get(key)!;
                    for (const [month, amount] of Object.entries(m.monthly)) {
                        existing.monthly[Number(month)] = (existing.monthly[Number(month)] || 0) + amount;
                    }
                    existing.total += m.total;
                }
            } else {
                key = m.memberId ? `member_${m.memberId}` : `name_${m.name}`;
                groupedMap.set(key, { ...m });
            }
        }
        return Array.from(groupedMap.values()).sort((a, b) => a.name.localeCompare(b.name, 'ko'));
    };

    const filteredMembers = getDisplayMembers().filter(m => {
        if (!selectedMonth) return true;
        return (m.monthly[selectedMonth] || 0) > 0;
    });

    const currentTotal = filteredMembers.reduce((s, m) => {
        if (!selectedMonth) return s + m.total;
        return s + (m.monthly[selectedMonth] || 0);
    }, 0);

    const handleExcelDownload = () => {
        let url = `/api/donation-receipts/excel?year=${year}&grouped=${grouped}`;
        if (selectedMonth) url += `&month=${selectedMonth}`;
        window.open(url, '_blank');
        const label = selectedMonth ? `${selectedMonth}월` : '연간';
        showToast(`${label} 엑셀 파일 다운로드를 시작합니다`, 'success');
    };

    return (
        <div className="animate-fade-in">
            <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                    <h1 className="page-title">기부금영수증 조회</h1>
                    <p className="page-subtitle">영수증 발급 대상 교인의 연간 헌금 내역을 조회하세요</p>
                </div>
                {/* Print styles */}
                <style>{`
                    @media print {
                        @page { size: A4 landscape; margin: 10mm; }
                        body, html { background-color: white !important; color: black !important; }
                        .sidebar, .no-print { display: none !important; }
                        .main-content { padding: 0 !important; margin: 0 !important; }
                        .card { border: none !important; box-shadow: none !important; padding: 0 !important; }
                        .receipt-table th, .receipt-table td { border-color: #ddd !important; color: black !important; }
                        .amount-income { color: black !important; -webkit-text-fill-color: black !important; }
                    }
                `}</style>
                <div className="month-selector" style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                    {/* Family group toggle */}
                    {familyGroups.length > 0 && (
                        <button className="btn no-print" onClick={() => setGrouped(g => !g)} style={{
                            display: 'flex', alignItems: 'center', gap: 6, padding: '8px 14px',
                            background: grouped ? 'rgba(108,99,255,0.15)' : 'var(--bg-secondary)',
                            border: `1px solid ${grouped ? 'rgba(108,99,255,0.4)' : 'var(--border-color)'}`,
                            borderRadius: 8, color: grouped ? 'var(--accent-primary)' : 'var(--text-primary)',
                            cursor: 'pointer', fontWeight: 600, fontSize: 13,
                        }}>
                            {grouped ? <ToggleRight size={18} /> : <ToggleLeft size={18} />}
                            가족 묶기
                        </button>
                    )}

                    {/* Excel download */}
                    <button className="btn no-print" onClick={handleExcelDownload} style={{
                        display: 'flex', alignItems: 'center', gap: 6, padding: '8px 14px',
                        background: 'rgba(0,230,118,0.08)', border: '1px solid rgba(0,230,118,0.3)',
                        borderRadius: 8, color: 'var(--accent-success)', cursor: 'pointer', fontWeight: 600, fontSize: 13,
                    }}>
                        <Download size={18} />
                        {selectedMonth ? `${selectedMonth}월 엑셀` : '엑셀 다운로드'}
                    </button>

                    <button className="btn no-print" onClick={() => window.print()} style={{
                        display: 'flex', alignItems: 'center', gap: 6, padding: '8px 14px',
                        background: 'var(--bg-secondary)', border: '1px solid var(--border-color)',
                        borderRadius: 8, color: 'var(--text-primary)', cursor: 'pointer', fontWeight: 600,
                    }}>
                        <Printer size={18} />
                        인쇄하기
                    </button>
                    <div style={{ display: 'flex', alignItems: 'center' }} className="no-print">
                        <button className="month-btn" onClick={() => setYear(y => y - 1)}>
                            <ChevronLeft size={18} />
                        </button>
                        <span className="month-label" style={{ minWidth: 80, textAlign: 'center', fontWeight: 'bold' }}>{year}년</span>
                        <button className="month-btn" onClick={() => setYear(y => y + 1)}>
                            <ChevronRight size={18} />
                        </button>
                    </div>

                    <select
                        className="form-select no-print"
                        style={{ marginLeft: 6, padding: '4px 8px', fontSize: 14, borderRadius: 6, border: '1px solid var(--border-color)' }}
                        value={selectedMonth || ''}
                        onChange={(e) => setSelectedMonth(e.target.value ? Number(e.target.value) : null)}
                    >
                        <option value="">전체 (연간)</option>
                        {MONTHS.map(m => (
                            <option key={m} value={m}>{m}월</option>
                        ))}
                    </select>
                </div>
            </div>

            {/* Summary Card */}
            <div style={{ display: 'flex', gap: 16, marginBottom: 24, flexWrap: 'wrap' }}>
                <div style={{
                    padding: '12px 20px',
                    background: 'rgba(108,99,255,0.08)',
                    borderRadius: 'var(--border-radius-sm)',
                    border: '1px solid rgba(108,99,255,0.2)',
                }}>
                    <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>영수증 발급 대상</span>
                    <div style={{ fontSize: 18, fontWeight: 700, color: 'var(--accent-primary)' }}>{filteredMembers.length}명</div>
                </div>
                <div style={{
                    padding: '12px 20px',
                    background: 'rgba(0,230,118,0.08)',
                    borderRadius: 'var(--border-radius-sm)',
                    border: '1px solid rgba(0,230,118,0.2)',
                }}>
                    <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>{selectedMonth ? `${selectedMonth}월 기부금 합계` : '연간 기부금 합계'}</span>
                    <div className="amount-income" style={{ fontSize: 18, fontWeight: 700 }}>{formatKRW(currentTotal)}</div>
                </div>
                {grouped && familyGroups.length > 0 && (
                    <div style={{
                        padding: '12px 20px',
                        background: 'rgba(255,167,38,0.08)',
                        borderRadius: 'var(--border-radius-sm)',
                        border: '1px solid rgba(255,167,38,0.2)',
                    }}>
                        <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>가족 그룹</span>
                        <div style={{ fontSize: 18, fontWeight: 700, color: '#ffa726' }}>{familyGroups.length}그룹</div>
                    </div>
                )}
            </div>

            {/* Receipt Table */}
            <div className="card">
                <div className="card-header">
                    <span className="card-title">
                        <Receipt size={16} style={{ marginRight: 8, verticalAlign: 'middle' }} />
                        {year}년 {selectedMonth ? `${selectedMonth}월` : ''} 기부금영수증 내역
                        {grouped && <span style={{ fontSize: 12, color: 'var(--accent-primary)', marginLeft: 8 }}>(가족 묶기 적용)</span>}
                    </span>
                </div>
                {loading ? (
                    <div className="empty-state"><div className="empty-state-text">로딩 중...</div></div>
                ) : !data || data.members.length === 0 ? (
                    <div className="empty-state">
                        <div className="empty-state-text">
                            <FileText size={32} style={{ marginBottom: 8, opacity: 0.4 }} />
                            <br />
                            {year}년 영수증 발급 대상이 없습니다
                        </div>
                        <p style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 8 }}>
                            거래 입력 시 &apos;영수증 발급&apos;에 체크하면 여기에 표시됩니다
                        </p>
                    </div>
                ) : (
                    <div className="table-container">
                        <table className="data-table receipt-table">
                            <thead>
                                <tr>
                                    <th style={{ position: 'sticky', left: 0, background: 'var(--bg-elevated)', zIndex: 2 }}>이름</th>
                                    {selectedMonth ? (
                                        <th style={{ textAlign: 'right', minWidth: 85 }}>{selectedMonth}월</th>
                                    ) : (
                                        MONTHS.map(m => <th key={m} style={{ textAlign: 'right', minWidth: 85 }}>{m}월</th>)
                                    )}
                                    <th style={{ textAlign: 'right', minWidth: 100, fontWeight: 700 }}>합계</th>
                                </tr>
                            </thead>
                            <tbody>
                                {filteredMembers.map((member, idx) => (
                                    <tr key={idx}>
                                        <td style={{
                                            position: 'sticky', left: 0, background: 'var(--bg-card)',
                                            fontWeight: 600, whiteSpace: 'nowrap', zIndex: 1,
                                        }}>
                                            {member.name}
                                            {member.memberId && (
                                                <span style={{ fontSize: 10, color: 'var(--accent-primary)', marginLeft: 4 }}>✓</span>
                                            )}
                                        </td>
                                        {selectedMonth ? (
                                            <td style={{ textAlign: 'right', fontFamily: 'monospace', fontSize: 13 }}>
                                                {member.monthly[selectedMonth] ? formatKRW(member.monthly[selectedMonth]) : '-'}
                                            </td>
                                        ) : (
                                            MONTHS.map(m => (
                                                <td key={m} style={{ textAlign: 'right', fontFamily: 'monospace', fontSize: 13 }}>
                                                    {member.monthly[m] ? formatKRW(member.monthly[m]) : '-'}
                                                </td>
                                            ))
                                        )}
                                        <td style={{ textAlign: 'right', fontWeight: 700, fontFamily: 'monospace' }} className="amount-income">
                                            {selectedMonth
                                                ? formatKRW(member.monthly[selectedMonth] || 0)
                                                : formatKRW(member.total)}
                                        </td>
                                    </tr>
                                ))}
                                {/* Totals Row */}
                                <tr style={{ borderTop: '2px solid var(--border-color)' }}>
                                    <td style={{
                                        position: 'sticky', left: 0, background: 'var(--bg-card)',
                                        fontWeight: 700,
                                    }}>합계</td>
                                    {selectedMonth ? (
                                        <td style={{ textAlign: 'right', fontWeight: 600, fontFamily: 'monospace', fontSize: 13 }}>
                                            {formatKRW(currentTotal)}
                                        </td>
                                    ) : (
                                        MONTHS.map(m => {
                                            const monthTotal = filteredMembers.reduce((s, mem) => s + (mem.monthly[m] || 0), 0);
                                            return (
                                                <td key={m} style={{ textAlign: 'right', fontWeight: 600, fontFamily: 'monospace', fontSize: 13 }}>
                                                    {monthTotal > 0 ? formatKRW(monthTotal) : '-'}
                                                </td>
                                            );
                                        })
                                    )}
                                    <td style={{ textAlign: 'right', fontWeight: 700, fontFamily: 'monospace', fontSize: 14 }} className="amount-income">
                                        {formatKRW(currentTotal)}
                                    </td>
                                </tr>
                            </tbody>
                        </table>
                    </div>
                )}
            </div>

            {toast && <div className={`toast ${toast.type}`}>{toast.msg}</div>}
        </div>
    );
}
