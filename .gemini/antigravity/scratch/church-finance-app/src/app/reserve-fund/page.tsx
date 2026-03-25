'use client';

import { useEffect, useState, useCallback } from 'react';
import {
    Wallet, ArrowDownCircle, ArrowUpCircle, Plus, Trash2, Edit3,
    CheckCircle2, XCircle, AlertTriangle, Info, Save, X
} from 'lucide-react';

/* ─────────────── Types ─────────────── */
interface FundSummary {
    id: number;
    name: string;
    memo: string;
    isReserve: boolean;
    sortOrder: number;
    incomeTotal: number;
    expenseTotal: number;
    balance: number;
    status: string;
    transactionCount: number;
}

interface PurposeTransaction {
    id: number;
    date: string;
    type: 'income' | 'expense';
    purposeFundId: number;
    purposeName: string;
    donor: string;
    detail: string;
    amount: number;
    confirmMemo: string;
}

interface Summary {
    totalIncome: number;
    totalExpense: number;
    totalBalance: number;
    fundCount: number;
    transactionCount: number;
    overSpentCount: number;
    emptyPurposeTransactions: number;
    unusedFundCount: number;
}

interface ApiData {
    funds: FundSummary[];
    transactions: PurposeTransaction[];
    summary: Summary;
}

/* ─────────────── Helpers ─────────────── */
const fmt = (n: number) => Math.round(n).toLocaleString();
const fmtDate = (d: string) => {
    const dt = new Date(d);
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
};
const toInputDate = (d: string) => fmtDate(d);

const statusBadge = (status: string) => {
    const map: Record<string, { bg: string; color: string; icon: React.ReactNode }> = {
        '아직 미사용': { bg: 'rgba(99,102,241,0.1)', color: '#6366f1', icon: <Info size={13} /> },
        '전액 사용': { bg: 'rgba(76,175,80,0.1)', color: '#4caf50', icon: <CheckCircle2 size={13} /> },
        '일부 사용': { bg: 'rgba(255,193,7,0.1)', color: '#f59e0b', icon: <AlertTriangle size={13} /> },
        '거래 없음': { bg: 'rgba(156,163,175,0.1)', color: '#9ca3af', icon: <XCircle size={13} /> },
    };
    const s = map[status] || map['거래 없음'];
    return (
        <span style={{
            display: 'inline-flex', alignItems: 'center', gap: 4,
            padding: '3px 10px', borderRadius: 20, fontSize: 12, fontWeight: 600,
            background: s.bg, color: s.color,
        }}>
            {s.icon} {status}
        </span>
    );
};

/* ─────────────── Page ─────────────── */
export default function ReserveFundPage() {
    const [data, setData] = useState<ApiData | null>(null);
    const [loading, setLoading] = useState(true);

    // Modals & forms
    const [showAddFund, setShowAddFund] = useState(false);
    const [editingFund, setEditingFund] = useState<FundSummary | null>(null);
    const [fundName, setFundName] = useState('');
    const [fundMemo, setFundMemo] = useState('');

    const [showAddTx, setShowAddTx] = useState(false);
    const [editingTx, setEditingTx] = useState<PurposeTransaction | null>(null);
    const [txDate, setTxDate] = useState(() => new Date().toISOString().slice(0, 10));
    const [txType, setTxType] = useState<'income' | 'expense'>('income');
    const [txFundId, setTxFundId] = useState<number>(0);
    const [txDonor, setTxDonor] = useState('');
    const [txDetail, setTxDetail] = useState('');
    const [txAmount, setTxAmount] = useState('');
    const [txConfirmMemo, setTxConfirmMemo] = useState('');

    const [activeTab, setActiveTab] = useState<'funds' | 'transactions'>('funds');

    const fetchData = useCallback(async () => {
        try {
            const res = await fetch('/api/reserve-fund');
            const d = await res.json();
            setData(d);
        } catch { /* ignore */ }
        finally { setLoading(false); }
    }, []);

    useEffect(() => { fetchData(); }, [fetchData]);

    /* ── Fund CRUD ── */
    const openAddFund = () => { setFundName(''); setFundMemo(''); setEditingFund(null); setShowAddFund(true); };
    const openEditFund = (f: FundSummary) => { setFundName(f.name); setFundMemo(f.memo); setEditingFund(f); setShowAddFund(true); };
    const closeFundModal = () => { setShowAddFund(false); setEditingFund(null); };

    const saveFund = async () => {
        if (!fundName.trim()) return;
        const method = editingFund ? 'PUT' : 'POST';
        const body = editingFund
            ? { id: editingFund.id, name: fundName, memo: fundMemo }
            : { name: fundName, memo: fundMemo };
        await fetch('/api/reserve-fund', { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
        closeFundModal();
        fetchData();
    };

    const deleteFund = async (id: number) => {
        if (!confirm('이 목적과 관련 거래를 모두 삭제하시겠습니까?')) return;
        await fetch('/api/reserve-fund', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }) });
        fetchData();
    };

    /* ── Transaction CRUD ── */
    const openAddTx = () => {
        setTxDate(new Date().toISOString().slice(0, 10));
        setTxType('income'); setTxFundId(data?.funds[0]?.id || 0);
        setTxDonor(''); setTxDetail(''); setTxAmount(''); setTxConfirmMemo('');
        setEditingTx(null); setShowAddTx(true);
    };
    const openEditTx = (t: PurposeTransaction) => {
        setTxDate(toInputDate(t.date)); setTxType(t.type); setTxFundId(t.purposeFundId);
        setTxDonor(t.donor); setTxDetail(t.detail); setTxAmount(String(t.amount));
        setTxConfirmMemo(t.confirmMemo); setEditingTx(t); setShowAddTx(true);
    };
    const closeTxModal = () => { setShowAddTx(false); setEditingTx(null); };

    const saveTx = async () => {
        if (!txDate || !txFundId || !txAmount) return;
        const body = {
            ...(editingTx ? { id: editingTx.id } : {}),
            date: txDate, type: txType, purposeFundId: txFundId,
            donor: txDonor, detail: txDetail, amount: Number(txAmount), confirmMemo: txConfirmMemo,
        };
        const method = editingTx ? 'PUT' : 'POST';
        await fetch('/api/reserve-fund/transactions', { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
        closeTxModal();
        fetchData();
    };

    const deleteTx = async (id: number) => {
        if (!confirm('이 거래를 삭제하시겠습니까?')) return;
        await fetch('/api/reserve-fund/transactions', { method: 'DELETE', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }) });
        fetchData();
    };

    /* ── Styles ── */
    const cardStyle: React.CSSProperties = { padding: '20px 24px', position: 'relative', overflow: 'hidden' };
    const thStyle: React.CSSProperties = { padding: '10px 14px', fontWeight: 600, borderBottom: '1px solid var(--border-color)', fontSize: 14 };
    const tdStyle: React.CSSProperties = { padding: '10px 14px', borderBottom: '1px solid var(--border-color)', fontSize: 14 };
    const modalOverlay: React.CSSProperties = {
        position: 'fixed', top: 0, left: 0, right: 0, bottom: 0,
        background: 'rgba(0,0,0,0.5)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 1000,
    };
    const modalBox: React.CSSProperties = {
        background: 'var(--bg-primary)', borderRadius: 16, padding: 28, width: 500, maxWidth: '90vw',
        boxShadow: '0 20px 60px rgba(0,0,0,0.3)', border: '1px solid var(--border-color)',
    };
    const inputStyle: React.CSSProperties = {
        width: '100%', padding: '10px 14px', borderRadius: 10, border: '1.5px solid var(--border-color)',
        background: 'var(--bg-secondary)', color: 'var(--text-primary)', fontSize: 14, outline: 'none',
    };
    const btnPrimary: React.CSSProperties = {
        padding: '10px 20px', borderRadius: 10, border: 'none', cursor: 'pointer',
        fontWeight: 600, fontSize: 14, color: 'white',
        background: 'linear-gradient(135deg, var(--accent-primary), #818cf8)',
    };
    const btnSecondary: React.CSSProperties = {
        padding: '10px 20px', borderRadius: 10, border: '1.5px solid var(--border-color)',
        cursor: 'pointer', fontWeight: 600, fontSize: 14,
        color: 'var(--text-secondary)', background: 'transparent',
    };
    const selectStyle: React.CSSProperties = { ...inputStyle, cursor: 'pointer' };

    if (loading || !data) {
        return (
            <div className="animate-fade-in">
                <div className="page-header">
                    <h1 className="page-title">목적헌금 관리</h1>
                    <p className="page-subtitle">로딩 중...</p>
                </div>
            </div>
        );
    }

    const { summary, funds, transactions } = data;

    return (
        <div className="animate-fade-in">
            {/* ──── Header ──── */}
            <div className="page-header">
                <div>
                    <h1 className="page-title">목적헌금 관리</h1>
                    <p className="page-subtitle">지정 목적헌금 및 예비금 관리 · 목적별 잔액 추적</p>
                </div>
            </div>

            {/* ──── Summary Cards ──── */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 16, marginBottom: 24 }}>
                {/* Total Income */}
                <div className="card" style={cardStyle}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                        <div style={{
                            width: 40, height: 40, borderRadius: 10,
                            background: 'linear-gradient(135deg, #4caf50, #66bb6a)',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                        }}>
                            <ArrowDownCircle size={22} color="white" />
                        </div>
                        <span style={{ fontSize: 14, color: 'var(--text-muted)', fontWeight: 500 }}>총 들어온 목적헌금</span>
                    </div>
                    <div style={{ fontSize: 28, fontWeight: 700, color: '#4caf50' }}>₩{fmt(summary.totalIncome)}</div>
                    <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>{summary.transactionCount}건 입력</div>
                </div>
                {/* Total Expense */}
                <div className="card" style={cardStyle}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                        <div style={{
                            width: 40, height: 40, borderRadius: 10,
                            background: 'linear-gradient(135deg, #ef5350, #e57373)',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                        }}>
                            <ArrowUpCircle size={22} color="white" />
                        </div>
                        <span style={{ fontSize: 14, color: 'var(--text-muted)', fontWeight: 500 }}>총 사용액</span>
                    </div>
                    <div style={{ fontSize: 28, fontWeight: 700, color: '#ef5350' }}>₩{fmt(summary.totalExpense)}</div>
                    <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>사용 내역</div>
                </div>
                {/* Balance */}
                <div className="card" style={{
                    ...cardStyle,
                    background: 'linear-gradient(135deg, rgba(99,102,241,0.08), rgba(99,102,241,0.03))',
                    border: '1.5px solid rgba(99,102,241,0.2)',
                }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                        <div style={{
                            width: 40, height: 40, borderRadius: 10,
                            background: 'linear-gradient(135deg, var(--accent-primary), #818cf8)',
                            display: 'flex', alignItems: 'center', justifyContent: 'center',
                        }}>
                            <Wallet size={22} color="white" />
                        </div>
                        <span style={{ fontSize: 14, color: 'var(--text-muted)', fontWeight: 500 }}>현재 남은 잔액</span>
                    </div>
                    <div style={{ fontSize: 28, fontWeight: 700, color: 'var(--accent-primary)' }}>₩{fmt(summary.totalBalance)}</div>
                    <div style={{ fontSize: 13, color: 'var(--text-muted)', marginTop: 4 }}>관리 중인 목적 {summary.fundCount}개</div>
                </div>
            </div>

            {/* ──── Tab Toggle ──── */}
            <div style={{ display: 'flex', gap: 8, marginBottom: 20 }}>
                <button
                    onClick={() => setActiveTab('funds')}
                    style={{
                        padding: '10px 24px', borderRadius: 10, border: 'none', cursor: 'pointer',
                        fontWeight: 600, fontSize: 14,
                        background: activeTab === 'funds' ? 'linear-gradient(135deg, var(--accent-primary), #818cf8)' : 'var(--bg-secondary)',
                        color: activeTab === 'funds' ? 'white' : 'var(--text-muted)',
                        transition: 'all 0.2s',
                    }}
                >
                    목적별 잔액 현황
                </button>
                <button
                    onClick={() => setActiveTab('transactions')}
                    style={{
                        padding: '10px 24px', borderRadius: 10, border: 'none', cursor: 'pointer',
                        fontWeight: 600, fontSize: 14,
                        background: activeTab === 'transactions' ? 'linear-gradient(135deg, var(--accent-primary), #818cf8)' : 'var(--bg-secondary)',
                        color: activeTab === 'transactions' ? 'white' : 'var(--text-muted)',
                        transition: 'all 0.2s',
                    }}
                >
                    거래 입력표
                </button>
            </div>

            {/* ──────────────────────── TAB 1: 목적별 잔액 현황 ──────────────────────── */}
            {activeTab === 'funds' && (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 300px', gap: 20 }}>
                    {/* Left: Fund table */}
                    <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
                        <div style={{
                            padding: '14px 20px',
                            background: 'linear-gradient(135deg, rgba(99,102,241,0.12), rgba(99,102,241,0.04))',
                            borderBottom: '2px solid var(--accent-primary)',
                            display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                        }}>
                            <span style={{ fontWeight: 700, fontSize: 16, color: 'var(--accent-primary)' }}>
                                목적별 잔액 현황
                            </span>
                            <button onClick={openAddFund} style={{
                                ...btnPrimary, padding: '6px 14px', fontSize: 13,
                                display: 'flex', alignItems: 'center', gap: 4,
                            }}>
                                <Plus size={15} /> 목적 추가
                            </button>
                        </div>
                        <div style={{ overflowX: 'auto' }}>
                            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                                <thead>
                                    <tr style={{ background: 'var(--bg-secondary)' }}>
                                        <th style={{ ...thStyle, textAlign: 'left' }}>목적</th>
                                        <th style={{ ...thStyle, textAlign: 'right' }}>누적수입</th>
                                        <th style={{ ...thStyle, textAlign: 'right' }}>누적사용</th>
                                        <th style={{ ...thStyle, textAlign: 'right' }}>현재잔액</th>
                                        <th style={{ ...thStyle, textAlign: 'center' }}>상태</th>
                                        <th style={{ ...thStyle, textAlign: 'left' }}>메모</th>
                                        <th style={{ ...thStyle, textAlign: 'center', width: 80 }}>관리</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {funds.length === 0 ? (
                                        <tr><td colSpan={7} style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)' }}>목적을 추가해주세요</td></tr>
                                    ) : funds.map((f, i) => (
                                        <tr key={f.id} style={{
                                            borderBottom: '1px solid var(--border-color)',
                                            background: i % 2 === 0 ? 'transparent' : 'var(--bg-secondary)',
                                        }}>
                                            <td style={{ ...tdStyle, fontWeight: 600 }}>
                                                {f.isReserve && <span style={{ color: '#f59e0b', marginRight: 4 }}>★</span>}
                                                {f.name}
                                            </td>
                                            <td style={{ ...tdStyle, textAlign: 'right', color: f.incomeTotal > 0 ? '#4caf50' : 'var(--text-muted)' }}>
                                                {f.incomeTotal > 0 ? `${fmt(f.incomeTotal)}원` : '-'}
                                            </td>
                                            <td style={{ ...tdStyle, textAlign: 'right', color: f.expenseTotal > 0 ? '#ef5350' : 'var(--text-muted)' }}>
                                                {f.expenseTotal > 0 ? `${fmt(f.expenseTotal)}원` : '-'}
                                            </td>
                                            <td style={{
                                                ...tdStyle, textAlign: 'right', fontWeight: 700,
                                                color: f.balance < 0 ? '#ef5350' : f.balance > 0 ? 'var(--accent-primary)' : 'var(--text-muted)',
                                            }}>
                                                {f.incomeTotal > 0 || f.expenseTotal > 0 ? `${fmt(f.balance)}원` : '-'}
                                            </td>
                                            <td style={{ ...tdStyle, textAlign: 'center' }}>{statusBadge(f.status)}</td>
                                            <td style={{ ...tdStyle, color: 'var(--text-muted)', fontSize: 13 }}>{f.memo || '-'}</td>
                                            <td style={{ ...tdStyle, textAlign: 'center' }}>
                                                <div style={{ display: 'flex', gap: 4, justifyContent: 'center' }}>
                                                    <button onClick={() => openEditFund(f)} title="수정"
                                                        style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', padding: 4 }}>
                                                        <Edit3 size={15} />
                                                    </button>
                                                    {!f.isReserve && (
                                                        <button onClick={() => deleteFund(f.id)} title="삭제"
                                                            style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#ef5350', padding: 4 }}>
                                                            <Trash2 size={15} />
                                                        </button>
                                                    )}
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                    {/* Totals row */}
                                    {funds.length > 0 && (
                                        <tr style={{ background: 'rgba(99,102,241,0.05)', borderTop: '2px solid var(--border-color)' }}>
                                            <td style={{ ...tdStyle, fontWeight: 700, color: 'var(--accent-primary)' }}>합계</td>
                                            <td style={{ ...tdStyle, textAlign: 'right', fontWeight: 700, color: '#4caf50' }}>{fmt(summary.totalIncome)}원</td>
                                            <td style={{ ...tdStyle, textAlign: 'right', fontWeight: 700, color: '#ef5350' }}>{fmt(summary.totalExpense)}원</td>
                                            <td style={{ ...tdStyle, textAlign: 'right', fontWeight: 700, fontSize: 16, color: 'var(--accent-primary)' }}>{fmt(summary.totalBalance)}원</td>
                                            <td colSpan={3} />
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    {/* Right: Verification panel */}
                    <div className="card" style={{ padding: 0, overflow: 'hidden', height: 'fit-content' }}>
                        <div style={{
                            padding: '14px 20px',
                            background: 'linear-gradient(135deg, rgba(245,158,11,0.12), rgba(245,158,11,0.04))',
                            borderBottom: '2px solid #f59e0b',
                        }}>
                            <span style={{ fontWeight: 700, fontSize: 16, color: '#f59e0b' }}>확인할 항목</span>
                        </div>
                        <div style={{ padding: 16 }}>
                            {[
                                { label: '입력된 거래 건수', value: summary.transactionCount, color: 'var(--accent-primary)' },
                                { label: '초과사용 목적 수', value: summary.overSpentCount, color: summary.overSpentCount > 0 ? '#ef5350' : '#4caf50' },
                                { label: '미사용 목적 수', value: summary.unusedFundCount, color: summary.unusedFundCount > 0 ? '#f59e0b' : '#4caf50' },
                                { label: '관리 중인 목적 수', value: summary.fundCount, color: 'var(--accent-primary)' },
                            ].map(item => (
                                <div key={item.label} style={{
                                    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                                    padding: '10px 0', borderBottom: '1px solid var(--border-color)',
                                }}>
                                    <span style={{ fontSize: 14, color: 'var(--text-secondary)' }}>{item.label}</span>
                                    <span style={{ fontSize: 18, fontWeight: 700, color: item.color }}>{item.value}</span>
                                </div>
                            ))}
                        </div>
                        <div style={{
                            margin: '0 16px 16px', padding: 14, borderRadius: 10,
                            background: 'rgba(99,102,241,0.06)', border: '1px solid rgba(99,102,241,0.15)', fontSize: 13,
                            color: 'var(--text-muted)', lineHeight: 1.6,
                        }}>
                            목적을 추가하고 거래 입력표에서 수입/사용을 기록하면 잔액이 자동 계산됩니다.
                        </div>
                    </div>
                </div>
            )}

            {/* ──────────────────────── TAB 2: 거래 입력표 ──────────────────────── */}
            {activeTab === 'transactions' && (
                <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
                    <div style={{
                        padding: '14px 20px',
                        background: 'linear-gradient(135deg, rgba(76,175,80,0.12), rgba(76,175,80,0.04))',
                        borderBottom: '2px solid #4caf50',
                        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    }}>
                        <span style={{ fontWeight: 700, fontSize: 16, color: '#4caf50' }}>
                            거래 입력표
                        </span>
                        <button onClick={openAddTx} style={{
                            ...btnPrimary, padding: '6px 14px', fontSize: 13,
                            background: 'linear-gradient(135deg, #4caf50, #66bb6a)',
                            display: 'flex', alignItems: 'center', gap: 4,
                        }}>
                            <Plus size={15} /> 거래 추가
                        </button>
                    </div>
                    <div style={{ overflowX: 'auto' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                            <thead>
                                <tr style={{ background: 'var(--bg-secondary)' }}>
                                    <th style={{ ...thStyle, textAlign: 'center', width: 110 }}>날짜</th>
                                    <th style={{ ...thStyle, textAlign: 'center', width: 70 }}>구분</th>
                                    <th style={{ ...thStyle, textAlign: 'left' }}>목적</th>
                                    <th style={{ ...thStyle, textAlign: 'left' }}>헌금자/사용처</th>
                                    <th style={{ ...thStyle, textAlign: 'left' }}>세부내용</th>
                                    <th style={{ ...thStyle, textAlign: 'right', width: 120 }}>금액</th>
                                    <th style={{ ...thStyle, textAlign: 'left' }}>확인메모</th>
                                    <th style={{ ...thStyle, textAlign: 'center', width: 80 }}>관리</th>
                                </tr>
                            </thead>
                            <tbody>
                                {transactions.length === 0 ? (
                                    <tr><td colSpan={8} style={{ padding: 40, textAlign: 'center', color: 'var(--text-muted)' }}>거래를 추가해주세요</td></tr>
                                ) : transactions.map((t, i) => (
                                    <tr key={t.id} style={{
                                        borderBottom: '1px solid var(--border-color)',
                                        background: i % 2 === 0 ? 'transparent' : 'var(--bg-secondary)',
                                    }}>
                                        <td style={{ ...tdStyle, textAlign: 'center', color: 'var(--text-secondary)' }}>{fmtDate(t.date)}</td>
                                        <td style={{ ...tdStyle, textAlign: 'center' }}>
                                            <span style={{
                                                padding: '2px 10px', borderRadius: 12, fontSize: 12, fontWeight: 600,
                                                background: t.type === 'income' ? 'rgba(76,175,80,0.1)' : 'rgba(239,83,80,0.1)',
                                                color: t.type === 'income' ? '#4caf50' : '#ef5350',
                                            }}>
                                                {t.type === 'income' ? '수입' : '사용'}
                                            </span>
                                        </td>
                                        <td style={{ ...tdStyle, fontWeight: 500 }}>{t.purposeName}</td>
                                        <td style={{ ...tdStyle }}>{t.donor || '-'}</td>
                                        <td style={{ ...tdStyle, color: 'var(--text-muted)', fontSize: 13 }}>{t.detail || '-'}</td>
                                        <td style={{
                                            ...tdStyle, textAlign: 'right', fontWeight: 600,
                                            color: t.type === 'income' ? '#4caf50' : '#ef5350',
                                        }}>
                                            {t.type === 'income' ? '+' : '-'}{fmt(t.amount)}원
                                        </td>
                                        <td style={{ ...tdStyle, color: 'var(--text-muted)', fontSize: 13 }}>{t.confirmMemo || '-'}</td>
                                        <td style={{ ...tdStyle, textAlign: 'center' }}>
                                            <div style={{ display: 'flex', gap: 4, justifyContent: 'center' }}>
                                                <button onClick={() => openEditTx(t)} title="수정"
                                                    style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', padding: 4 }}>
                                                    <Edit3 size={15} />
                                                </button>
                                                <button onClick={() => deleteTx(t.id)} title="삭제"
                                                    style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#ef5350', padding: 4 }}>
                                                    <Trash2 size={15} />
                                                </button>
                                            </div>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            {/* ──────────────────────── Modal: Fund Add/Edit ──────────────────────── */}
            {showAddFund && (
                <div style={modalOverlay} onClick={closeFundModal}>
                    <div style={modalBox} onClick={e => e.stopPropagation()}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
                            <h3 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>
                                {editingFund ? '목적 수정' : '새 목적 추가'}
                            </h3>
                            <button onClick={closeFundModal} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}>
                                <X size={20} />
                            </button>
                        </div>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
                            <div>
                                <label style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6, display: 'block' }}>목적명 *</label>
                                <input value={fundName} onChange={e => setFundName(e.target.value)}
                                    placeholder="예: 캠퍼스선교" style={inputStyle}
                                    disabled={editingFund?.isReserve} />
                            </div>
                            <div>
                                <label style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6, display: 'block' }}>메모</label>
                                <input value={fundMemo} onChange={e => setFundMemo(e.target.value)}
                                    placeholder="선택 사항" style={inputStyle} />
                            </div>
                            <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 8 }}>
                                <button onClick={closeFundModal} style={btnSecondary}>취소</button>
                                <button onClick={saveFund} style={btnPrimary}>
                                    <Save size={15} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                                    {editingFund ? '수정' : '추가'}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* ──────────────────────── Modal: Transaction Add/Edit ──────────────────────── */}
            {showAddTx && (
                <div style={modalOverlay} onClick={closeTxModal}>
                    <div style={{ ...modalBox, width: 560 }} onClick={e => e.stopPropagation()}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
                            <h3 style={{ margin: 0, fontSize: 18, fontWeight: 700 }}>
                                {editingTx ? '거래 수정' : '새 거래 추가'}
                            </h3>
                            <button onClick={closeTxModal} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}>
                                <X size={20} />
                            </button>
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14 }}>
                            <div>
                                <label style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6, display: 'block' }}>날짜 *</label>
                                <input type="date" value={txDate} onChange={e => setTxDate(e.target.value)} style={inputStyle} />
                            </div>
                            <div>
                                <label style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6, display: 'block' }}>구분 *</label>
                                <select value={txType} onChange={e => setTxType(e.target.value as 'income' | 'expense')} style={selectStyle}>
                                    <option value="income">수입</option>
                                    <option value="expense">사용</option>
                                </select>
                            </div>
                            <div style={{ gridColumn: 'span 2' }}>
                                <label style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6, display: 'block' }}>목적 *</label>
                                <select value={txFundId} onChange={e => setTxFundId(Number(e.target.value))} style={selectStyle}>
                                    <option value={0} disabled>목적을 선택하세요</option>
                                    {funds.map(f => (
                                        <option key={f.id} value={f.id}>{f.isReserve ? '★ ' : ''}{f.name}</option>
                                    ))}
                                </select>
                            </div>
                            <div>
                                <label style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6, display: 'block' }}>헌금자/사용처</label>
                                <input value={txDonor} onChange={e => setTxDonor(e.target.value)}
                                    placeholder="예: 홍길동" style={inputStyle} />
                            </div>
                            <div>
                                <label style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6, display: 'block' }}>금액 (원) *</label>
                                <input type="number" value={txAmount} onChange={e => setTxAmount(e.target.value)}
                                    placeholder="100000" style={inputStyle} />
                            </div>
                            <div style={{ gridColumn: 'span 2' }}>
                                <label style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6, display: 'block' }}>세부내용</label>
                                <input value={txDetail} onChange={e => setTxDetail(e.target.value)}
                                    placeholder="선택 사항" style={inputStyle} />
                            </div>
                            <div style={{ gridColumn: 'span 2' }}>
                                <label style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6, display: 'block' }}>확인메모</label>
                                <input value={txConfirmMemo} onChange={e => setTxConfirmMemo(e.target.value)}
                                    placeholder="선택 사항" style={inputStyle} />
                            </div>
                        </div>
                        <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end', marginTop: 20 }}>
                            <button onClick={closeTxModal} style={btnSecondary}>취소</button>
                            <button onClick={saveTx} style={{
                                ...btnPrimary,
                                background: txType === 'income'
                                    ? 'linear-gradient(135deg, #4caf50, #66bb6a)'
                                    : 'linear-gradient(135deg, #ef5350, #e57373)',
                            }}>
                                <Save size={15} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                                {editingTx ? '수정' : txType === 'income' ? '수입 추가' : '사용 추가'}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
