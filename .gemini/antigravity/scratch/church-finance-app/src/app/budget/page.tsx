'use client';

import { useEffect, useState, useCallback } from 'react';
import { ChevronLeft, ChevronRight, Save, ChevronDown, ChevronUp } from 'lucide-react';

interface SubCategory {
    id: number;
    name: string;
    categoryId: number;
}

interface Category {
    id: number;
    name: string;
    type: string;
    subCategories: SubCategory[];
}

interface AccountInfo {
    id: number;
    name: string;
}

export default function BudgetPage() {
    const [year, setYear] = useState(new Date().getFullYear());
    const [categories, setCategories] = useState<Category[]>([]);
    const [accounts, setAccounts] = useState<AccountInfo[]>([]);
    const [budgetMap, setBudgetMap] = useState<Record<string, number>>({});
    const [monthlyActuals, setMonthlyActuals] = useState<Record<number, Record<string, number>>>({});
    const [cumulativeActuals, setCumulativeActuals] = useState<Record<string, number>>({});
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [toast, setToast] = useState<{ msg: string; type: string } | null>(null);
    const [tab, setTab] = useState<'expense' | 'income'>('expense');
    const [expandedRows, setExpandedRows] = useState<Set<number>>(new Set());

    const showToast = (msg: string, type: string) => {
        setToast({ msg, type });
        setTimeout(() => setToast(null), 3000);
    };

    const fetchData = useCallback(async () => {
        setLoading(true);
        try {
            const res = await fetch(`/api/budget?year=${year}`);
            const data = await res.json();
            setCategories(data.categories || []);
            setAccounts(data.accounts || []);
            setBudgetMap(data.budgetMap || {});
            setMonthlyActuals(data.monthlyActuals || {});
            setCumulativeActuals(data.cumulativeActuals || {});
        } catch (err) {
            console.error(err);
        }
        setLoading(false);
    }, [year]);

    useEffect(() => { fetchData(); }, [fetchData]);

    const getBudget = (accountId: number, subCatId: number) => budgetMap[`${accountId}:${subCatId}`] || 0;
    const getCumulative = (accountId: number, subCatId: number) => cumulativeActuals[`${accountId}:${subCatId}`] || 0;
    const getMonthlyActual = (month: number, accountId: number, subCatId: number) => (monthlyActuals[month] || {})[`${accountId}:${subCatId}`] || 0;

    const setBudgetValue = (accountId: number, subCatId: number, value: number) => {
        setBudgetMap(prev => ({ ...prev, [`${accountId}:${subCatId}`]: value }));
    };

    const saveBudgets = async () => {
        setSaving(true);
        try {
            const items: { subCategoryId: number; accountId: number; amount: number }[] = [];
            for (const [key, amount] of Object.entries(budgetMap)) {
                if (amount > 0) {
                    const [accId, subCatId] = key.split(':').map(Number);
                    items.push({ subCategoryId: subCatId, accountId: accId, amount });
                }
            }
            const res = await fetch('/api/budget', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ year, items }),
            });
            if (res.ok) showToast('예산이 저장되었습니다', 'success');
            else showToast('저장 실패', 'error');
        } catch {
            showToast('저장 오류', 'error');
        }
        setSaving(false);
    };

    const toggleRow = (subCatId: number) => {
        setExpandedRows(prev => {
            const next = new Set(prev);
            if (next.has(subCatId)) next.delete(subCatId);
            else next.add(subCatId);
            return next;
        });
    };

    const filteredCategories = categories.filter(c => c.type === tab);
    const fmt = (n: number) => n.toLocaleString();
    const fiscalMonths = [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 1, 2];

    if (loading) {
        return (
            <div className="animate-fade-in">
                <div className="page-header">
                    <h1 className="page-title">예산 관리</h1>
                    <p className="page-subtitle">로딩 중...</p>
                </div>
            </div>
        );
    }

    // Calculate totals per account
    const accountTotals: Record<number, { budget: number; spent: number; remaining: number }> = {};
    let grandBudget = 0, grandSpent = 0;
    for (const acc of accounts) {
        let budget = 0, spent = 0;
        for (const cat of filteredCategories) {
            for (const sub of cat.subCategories) {
                budget += getBudget(acc.id, sub.id);
                spent += getCumulative(acc.id, sub.id);
            }
        }
        accountTotals[acc.id] = { budget, spent, remaining: budget - spent };
        grandBudget += budget;
        grandSpent += spent;
    }

    return (
        <div className="animate-fade-in">
            <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                    <h1 className="page-title">예산 관리</h1>
                    <p className="page-subtitle">회계연도 {year}년 ({year}/2/15 ~ {year + 1}/2/14)</p>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <button className="btn btn-primary" onClick={saveBudgets} disabled={saving}
                        style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <Save size={16} />
                        {saving ? '저장 중...' : '저장'}
                    </button>
                    <div className="month-selector">
                        <button className="month-btn" onClick={() => setYear(y => y - 1)}><ChevronLeft size={18} /></button>
                        <span className="month-label">{year}년</span>
                        <button className="month-btn" onClick={() => setYear(y => y + 1)}><ChevronRight size={18} /></button>
                    </div>
                </div>
            </div>

            {/* Summary Cards */}
            <div className="stats-grid" style={{ marginBottom: 24 }}>
                {accounts.map(acc => (
                    <div className="card" key={acc.id}>
                        <div className="card-header">
                            <span className="card-title">{acc.name}</span>
                        </div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                            <div>
                                <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>예산</div>
                                <div style={{ fontSize: 15, fontWeight: 700 }}>{fmt(accountTotals[acc.id]?.budget || 0)}원</div>
                            </div>
                            <div>
                                <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>지출</div>
                                <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--accent-danger)' }}>{fmt(accountTotals[acc.id]?.spent || 0)}원</div>
                            </div>
                            <div>
                                <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>잔액</div>
                                <div style={{ fontSize: 15, fontWeight: 700, color: (accountTotals[acc.id]?.remaining || 0) < 0 ? 'var(--accent-danger)' : 'var(--accent-primary)' }}>
                                    {fmt(accountTotals[acc.id]?.remaining || 0)}원
                                </div>
                            </div>
                        </div>
                        <div className="progress-bar" style={{ height: 6 }}>
                            <div className="progress-fill" style={{
                                width: `${Math.min(((accountTotals[acc.id]?.spent || 0) / Math.max(accountTotals[acc.id]?.budget || 1, 1)) * 100, 100)}%`,
                                background: ((accountTotals[acc.id]?.spent || 0) > (accountTotals[acc.id]?.budget || 0)) ? 'var(--gradient-expense)' : 'var(--gradient-primary)',
                            }} />
                        </div>
                    </div>
                ))}
                <div className="card">
                    <div className="card-header"><span className="card-title">합계</span></div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8 }}>
                        <div>
                            <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>예산</div>
                            <div style={{ fontSize: 15, fontWeight: 700 }}>{fmt(grandBudget)}원</div>
                        </div>
                        <div>
                            <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>지출</div>
                            <div style={{ fontSize: 15, fontWeight: 700, color: 'var(--accent-danger)' }}>{fmt(grandSpent)}원</div>
                        </div>
                        <div>
                            <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>잔액</div>
                            <div style={{ fontSize: 15, fontWeight: 700, color: (grandBudget - grandSpent) < 0 ? 'var(--accent-danger)' : 'var(--accent-primary)' }}>
                                {fmt(grandBudget - grandSpent)}원
                            </div>
                        </div>
                    </div>
                    <div className="progress-bar" style={{ height: 6 }}>
                        <div className="progress-fill" style={{
                            width: `${Math.min((grandSpent / Math.max(grandBudget, 1)) * 100, 100)}%`,
                            background: grandSpent > grandBudget ? 'var(--gradient-expense)' : 'var(--gradient-primary)',
                        }} />
                    </div>
                </div>
            </div>

            {/* Tabs */}
            <div style={{ display: 'flex', gap: 8, marginBottom: 20 }}>
                <button className={`btn ${tab === 'expense' ? 'btn-primary' : ''}`}
                    onClick={() => setTab('expense')}>지출 예산</button>
                <button className={`btn ${tab === 'income' ? 'btn-primary' : ''}`}
                    onClick={() => setTab('income')}>수입 예산</button>
            </div>

            {/* Budget Table */}
            <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
                <div className="table-container">
                    <table className="data-table" style={{ fontSize: 13 }}>
                        <thead>
                            <tr>
                                <th style={{ width: 60, textAlign: 'center' }}>항</th>
                                <th style={{ textAlign: 'center', width: 100 }}>목</th>
                                {accounts.map(acc => (
                                    <th key={`budget-${acc.id}`} style={{ textAlign: 'center', minWidth: 120 }}>
                                        {acc.name} 예산
                                    </th>
                                ))}
                                <th style={{ textAlign: 'center', minWidth: 100 }}>합계</th>
                                <th style={{ textAlign: 'center', minWidth: 100 }}>누적 지출</th>
                                <th style={{ textAlign: 'center', minWidth: 100 }}>잔액</th>
                                <th style={{ textAlign: 'center', width: 50 }}>소진률</th>
                                <th style={{ textAlign: 'center', minWidth: 130 }}>진행</th>
                                <th style={{ width: 36 }}></th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredCategories.map(cat => (
                                cat.subCategories.map((sub, idx) => {
                                    const totalBudget = accounts.reduce((s, a) => s + getBudget(a.id, sub.id), 0);
                                    const totalSpent = accounts.reduce((s, a) => s + getCumulative(a.id, sub.id), 0);
                                    const remaining = totalBudget - totalSpent;
                                    const pct = totalBudget > 0 ? Math.round((totalSpent / totalBudget) * 100) : 0;
                                    const isExpanded = expandedRows.has(sub.id);

                                    return (
                                        <><tr key={sub.id}>
                                            {idx === 0 && (
                                                <td rowSpan={cat.subCategories.length * (isExpanded ? 2 : 1)} style={{
                                                    textAlign: 'center', fontWeight: 600, verticalAlign: 'middle',
                                                    borderRight: '1px solid var(--border-color)',
                                                    color: 'var(--accent-primary)', fontSize: 13,
                                                }}>
                                                    {cat.name}
                                                </td>
                                            )}
                                            <td style={{ fontWeight: 500, fontSize: 12 }}>{sub.name}</td>
                                            {accounts.map(acc => (
                                                <td key={`b-${acc.id}-${sub.id}`} style={{ padding: '2px 3px' }}>
                                                    <input
                                                        type="number"
                                                        className="form-input"
                                                        value={getBudget(acc.id, sub.id) || ''}
                                                        onChange={e => setBudgetValue(acc.id, sub.id, parseInt(e.target.value) || 0)}
                                                        placeholder="0"
                                                        style={{ width: '100%', textAlign: 'right', fontSize: 12, padding: '3px 5px' }}
                                                    />
                                                </td>
                                            ))}
                                            <td style={{ textAlign: 'right', fontSize: 12, fontWeight: 600, padding: '4px 6px', background: 'var(--bg-secondary)' }}>
                                                {fmt(totalBudget)}
                                            </td>
                                            <td style={{ textAlign: 'right', fontSize: 12, padding: '4px 6px', color: totalSpent > totalBudget && totalBudget > 0 ? 'var(--accent-danger)' : 'var(--text-primary)' }}>
                                                {fmt(totalSpent)}
                                            </td>
                                            <td style={{ textAlign: 'right', fontSize: 12, padding: '4px 6px', fontWeight: 600, color: remaining < 0 ? 'var(--accent-danger)' : 'var(--accent-primary)' }}>
                                                {totalBudget > 0 ? fmt(remaining) : '-'}
                                            </td>
                                            <td style={{ textAlign: 'center', fontSize: 11, fontWeight: 600, color: pct > 100 ? 'var(--accent-danger)' : pct > 80 ? '#ffa726' : 'var(--text-secondary)' }}>
                                                {totalBudget > 0 ? `${pct}%` : '-'}
                                            </td>
                                            <td style={{ padding: '6px 4px' }}>
                                                {totalBudget > 0 && (
                                                    <div className="progress-bar" style={{ height: 7 }}>
                                                        <div className="progress-fill" style={{
                                                            width: `${Math.min(pct, 100)}%`,
                                                            background: pct > 100 ? 'var(--gradient-expense)' : pct > 80 ? 'linear-gradient(90deg, #ffa726, #ff9800)' : 'var(--gradient-primary)',
                                                        }} />
                                                    </div>
                                                )}
                                            </td>
                                            <td style={{ textAlign: 'center', padding: '2px' }}>
                                                <button onClick={() => toggleRow(sub.id)} style={{
                                                    background: 'none', border: 'none', cursor: 'pointer', padding: 2,
                                                    color: 'var(--text-secondary)', display: 'flex', alignItems: 'center',
                                                }}>
                                                    {isExpanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                                                </button>
                                            </td>
                                        </tr>
                                            {/* Monthly breakdown (expanded) */}
                                            {isExpanded && (
                                                <tr key={`${sub.id}-detail`}>
                                                    <td colSpan={accounts.length + 7} style={{ padding: 0, background: 'var(--bg-secondary)' }}>
                                                        <div style={{ overflowX: 'auto' }}>
                                                            <table style={{ width: '100%', fontSize: 11, borderCollapse: 'collapse' }}>
                                                                <thead>
                                                                    <tr style={{ background: 'var(--bg-tertiary)' }}>
                                                                        <th style={{ padding: '4px 8px', textAlign: 'center', width: 50 }}>월</th>
                                                                        {accounts.map(acc => (
                                                                            <th key={`mh-${acc.id}`} style={{ padding: '4px 8px', textAlign: 'center' }}>{acc.name}</th>
                                                                        ))}
                                                                        <th style={{ padding: '4px 8px', textAlign: 'center' }}>합계</th>
                                                                        <th style={{ padding: '4px 8px', textAlign: 'center' }}>누적</th>
                                                                        <th style={{ padding: '4px 8px', textAlign: 'center' }}>잔액</th>
                                                                    </tr>
                                                                </thead>
                                                                <tbody>
                                                                    {(() => {
                                                                        let cumSum = 0;
                                                                        return fiscalMonths.map(fm => {
                                                                            const monthTotal = accounts.reduce((s, a) => s + getMonthlyActual(fm, a.id, sub.id), 0);
                                                                            cumSum += monthTotal;
                                                                            const monthRemaining = totalBudget - cumSum;
                                                                            return (
                                                                                <tr key={`m-${fm}`} style={{ borderBottom: '1px solid var(--border-color)' }}>
                                                                                    <td style={{ padding: '3px 8px', textAlign: 'center', fontWeight: 600 }}>{fm}월</td>
                                                                                    {accounts.map(acc => (
                                                                                        <td key={`mv-${acc.id}-${fm}`} style={{ padding: '3px 8px', textAlign: 'right', color: getMonthlyActual(fm, acc.id, sub.id) > 0 ? 'var(--text-primary)' : 'var(--text-tertiary)' }}>
                                                                                            {getMonthlyActual(fm, acc.id, sub.id) > 0 ? fmt(getMonthlyActual(fm, acc.id, sub.id)) : '-'}
                                                                                        </td>
                                                                                    ))}
                                                                                    <td style={{ padding: '3px 8px', textAlign: 'right', fontWeight: 500 }}>
                                                                                        {monthTotal > 0 ? fmt(monthTotal) : '-'}
                                                                                    </td>
                                                                                    <td style={{ padding: '3px 8px', textAlign: 'right', fontSize: 10, color: 'var(--text-secondary)' }}>
                                                                                        {cumSum > 0 ? fmt(cumSum) : '-'}
                                                                                    </td>
                                                                                    <td style={{ padding: '3px 8px', textAlign: 'right', fontWeight: 500, color: monthRemaining < 0 ? 'var(--accent-danger)' : 'var(--accent-primary)' }}>
                                                                                        {totalBudget > 0 ? fmt(monthRemaining) : '-'}
                                                                                    </td>
                                                                                </tr>
                                                                            );
                                                                        });
                                                                    })()}
                                                                </tbody>
                                                            </table>
                                                        </div>
                                                    </td>
                                                </tr>
                                            )}
                                        </>
                                    );
                                })
                            ))}
                            {/* Total row */}
                            <tr style={{ borderTop: '3px solid var(--border-color)', fontWeight: 700, fontSize: 14, background: 'var(--bg-secondary)' }}>
                                <td colSpan={2} style={{ textAlign: 'center', padding: '10px' }}>합계</td>
                                {accounts.map(acc => {
                                    const accBudget = accountTotals[acc.id]?.budget || 0;
                                    return (
                                        <td key={`t-${acc.id}`} style={{ textAlign: 'right', padding: '10px 6px' }}>
                                            {fmt(accBudget)}
                                        </td>
                                    );
                                })}
                                <td style={{ textAlign: 'right', padding: '10px 6px' }}>{fmt(grandBudget)}</td>
                                <td style={{ textAlign: 'right', padding: '10px 6px', color: 'var(--accent-danger)' }}>{fmt(grandSpent)}</td>
                                <td style={{ textAlign: 'right', padding: '10px 6px', color: (grandBudget - grandSpent) < 0 ? 'var(--accent-danger)' : 'var(--accent-primary)' }}>
                                    {fmt(grandBudget - grandSpent)}
                                </td>
                                <td style={{ textAlign: 'center', padding: '10px' }}>
                                    {grandBudget > 0 ? `${Math.round((grandSpent / grandBudget) * 100)}%` : '-'}
                                </td>
                                <td style={{ padding: '10px 4px' }}>
                                    {grandBudget > 0 && (
                                        <div className="progress-bar" style={{ height: 8 }}>
                                            <div className="progress-fill" style={{
                                                width: `${Math.min((grandSpent / grandBudget) * 100, 100)}%`,
                                                background: grandSpent > grandBudget ? 'var(--gradient-expense)' : 'var(--gradient-primary)',
                                            }} />
                                        </div>
                                    )}
                                </td>
                                <td></td>
                            </tr>
                        </tbody>
                    </table>
                </div>
            </div>

            {toast && <div className={`toast ${toast.type}`}>{toast.msg}</div>}
        </div>
    );
}
