'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { Plus, Trash2, ChevronLeft, ChevronRight, X, Receipt, Search, Filter, Edit3 } from 'lucide-react';
import { formatKRW, formatMonthYear, formatFiscalMonthLabel } from '@/lib/utils';

interface Account {
    id: number;
    name: string;
}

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

interface Member {
    id: number;
    name: string;
}

interface Transaction {
    id: number;
    date: string;
    amount: number;
    description: string;
    memo: string;
    donorName: string;
    needsReceipt: boolean;
    member: Member | null;
    account: { id: number; name: string };
    subCategory: { id: number; name: string; category: { id: number; name: string; type: string } };
}

interface LineItem {
    key: number;
    subCategoryId: string;
    amount: string;
    description: string;
    memo: string;
    donorName: string;
    needsReceipt: boolean;
    memberId: number | null;
}

let lineKeyCounter = 0;

function createEmptyLine(): LineItem {
    return { key: ++lineKeyCounter, subCategoryId: '', amount: '', description: '', memo: '', donorName: '', needsReceipt: false, memberId: null };
}

export default function TransactionsPage() {
    const [transactions, setTransactions] = useState<Transaction[]>([]);
    const [accounts, setAccounts] = useState<Account[]>([]);
    const [categories, setCategories] = useState<Category[]>([]);
    const [members, setMembers] = useState<Member[]>([]);
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const [currentDate, setCurrentDate] = useState(new Date());
    const [toast, setToast] = useState<{ msg: string; type: string } | null>(null);

    // Search/Filter state
    const [searchText, setSearchText] = useState('');
    const [showFilters, setShowFilters] = useState(false);
    const [filterAccountId, setFilterAccountId] = useState('');
    const [filterCategoryId, setFilterCategoryId] = useState('');

    // Batch form state
    const [formDate, setFormDate] = useState('');
    const [formAccountId, setFormAccountId] = useState('');
    const [activeType, setActiveType] = useState<'income' | 'expense'>('income');
    const [lineItems, setLineItems] = useState<LineItem[]>([]);
    const [submitting, setSubmitting] = useState(false);

    // Edit modal state
    const [editTransaction, setEditTransaction] = useState<Transaction | null>(null);
    const [editDate, setEditDate] = useState('');
    const [editAmount, setEditAmount] = useState('');
    const [editDescription, setEditDescription] = useState('');
    const [editMemo, setEditMemo] = useState('');
    const [editAccountId, setEditAccountId] = useState('');
    const [editSubCategoryId, setEditSubCategoryId] = useState('');
    const [editDonorName, setEditDonorName] = useState('');
    const [editNeedsReceipt, setEditNeedsReceipt] = useState(false);

    // Autocomplete state
    const [activeAutocomplete, setActiveAutocomplete] = useState<number | null>(null);
    const [suggestions, setSuggestions] = useState<Member[]>([]);
    const autocompleteRef = useRef<HTMLDivElement>(null);

    const filteredCategories = categories.filter(c => c.type === activeType);
    const isIncomeType = activeType === 'income';

    const showToast = (msg: string, type: string) => {
        setToast({ msg, type });
        setTimeout(() => setToast(null), 3000);
    };

    const fetchTransactions = useCallback(async () => {
        setLoading(true);
        const monthStr = `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, '0')}`;
        const params = new URLSearchParams({ month: monthStr });
        if (searchText) params.set('search', searchText);
        if (filterAccountId) params.set('accountId', filterAccountId);
        if (filterCategoryId) params.set('categoryId', filterCategoryId);

        const res = await fetch(`/api/transactions?${params.toString()}`);
        const json = await res.json();
        setTransactions(json);
        setLoading(false);
    }, [currentDate, searchText, filterAccountId, filterCategoryId]);

    useEffect(() => {
        Promise.all([
            fetch('/api/accounts').then(r => r.json()),
            fetch('/api/categories').then(r => r.json()),
            fetch('/api/members').then(r => r.json()),
        ]).then(([acc, cat, mem]) => {
            setAccounts(acc);
            setCategories(cat);
            setMembers(mem);
        });
    }, []);

    useEffect(() => {
        fetchTransactions();
    }, [fetchTransactions]);

    // Close autocomplete on outside click
    useEffect(() => {
        const handler = (e: MouseEvent) => {
            if (autocompleteRef.current && !autocompleteRef.current.contains(e.target as Node)) {
                setActiveAutocomplete(null);
            }
        };
        document.addEventListener('mousedown', handler);
        return () => document.removeEventListener('mousedown', handler);
    }, []);

    const changeMonth = (delta: number) => {
        setCurrentDate(prev => {
            const d = new Date(prev);
            d.setMonth(d.getMonth() + delta);
            return d;
        });
    };

    const openModal = () => {
        const today = new Date();
        setFormDate(today.toISOString().split('T')[0]);
        setFormAccountId(accounts[0]?.id.toString() || '');
        setActiveType('income');
        setLineItems([createEmptyLine(), createEmptyLine(), createEmptyLine()]);
        setShowModal(true);
    };

    // Edit modal
    const openEdit = (tx: Transaction) => {
        setEditTransaction(tx);
        setEditDate(new Date(tx.date).toISOString().split('T')[0]);
        setEditAmount(tx.amount.toString());
        setEditDescription(tx.description);
        setEditMemo(tx.memo || '');
        setEditAccountId(tx.account.id.toString());
        setEditSubCategoryId(tx.subCategory.id.toString());
        setEditDonorName(tx.donorName);
        setEditNeedsReceipt(tx.needsReceipt);
    };

    const handleEditSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!editTransaction) return;
        try {
            const res = await fetch(`/api/transactions/${editTransaction.id}`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    date: editDate,
                    amount: editAmount,
                    description: editDescription,
                    memo: editMemo,
                    accountId: editAccountId,
                    subCategoryId: editSubCategoryId,
                    donorName: editDonorName,
                    needsReceipt: editNeedsReceipt,
                }),
            });
            if (res.ok) {
                showToast('거래가 수정되었습니다', 'success');
                setEditTransaction(null);
                fetchTransactions();
            } else {
                showToast('수정에 실패했습니다', 'error');
            }
        } catch {
            showToast('오류가 발생했습니다', 'error');
        }
    };

    // Line item helpers
    const updateLine = (key: number, field: keyof LineItem, value: string | boolean | number | null) => {
        setLineItems(prev => prev.map(item =>
            item.key === key ? { ...item, [field]: value } : item
        ));
    };

    const handleDonorNameChange = (key: number, value: string) => {
        updateLine(key, 'donorName', value);
        updateLine(key, 'memberId', null);
        if (value.length > 0) {
            const filtered = members.filter(m => m.name.includes(value));
            setSuggestions(filtered);
            setActiveAutocomplete(key);
        } else {
            setActiveAutocomplete(null);
        }
    };

    const selectMember = (key: number, member: Member) => {
        setLineItems(prev => prev.map(item =>
            item.key === key ? { ...item, donorName: member.name, memberId: member.id } : item
        ));
        setActiveAutocomplete(null);
    };

    const removeLine = (key: number) => {
        setLineItems(prev => prev.length > 1 ? prev.filter(item => item.key !== key) : prev);
    };

    const addLine = () => {
        setLineItems(prev => [...prev, createEmptyLine()]);
    };

    const validItems = lineItems.filter(item => item.subCategoryId && item.amount && parseInt(item.amount) > 0);
    const batchTotal = validItems.reduce((sum, item) => sum + (parseInt(item.amount) || 0), 0);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (validItems.length === 0 || !formAccountId) return;

        setSubmitting(true);
        try {
            const res = await fetch('/api/transactions', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    date: formDate,
                    accountId: formAccountId,
                    items: validItems.map(item => ({
                        subCategoryId: item.subCategoryId,
                        amount: item.amount,
                        description: item.description,
                        memo: item.memo,
                        donorName: item.donorName,
                        needsReceipt: item.needsReceipt,
                        memberId: item.memberId,
                    })),
                }),
            });

            if (res.ok) {
                showToast(`${validItems.length}건의 거래가 추가되었습니다`, 'success');
                setShowModal(false);
                fetchTransactions();
            } else {
                showToast('거래 추가에 실패했습니다', 'error');
            }
        } catch {
            showToast('오류가 발생했습니다', 'error');
        }
        setSubmitting(false);
    };

    const handleDelete = async (id: number) => {
        if (!confirm('이 거래를 삭제하시겠습니까?')) return;
        try {
            const res = await fetch(`/api/transactions/${id}`, { method: 'DELETE' });
            if (res.ok) {
                showToast('거래가 삭제되었습니다', 'success');
                fetchTransactions();
            }
        } catch {
            showToast('삭제에 실패했습니다', 'error');
        }
    };

    const incomeTransactions = transactions.filter(t => t.subCategory.category.type === 'income');
    const expenseTransactions = transactions.filter(t => t.subCategory.category.type === 'expense');
    const totalIncome = incomeTransactions.reduce((s, t) => s + t.amount, 0);
    const totalExpense = expenseTransactions.reduce((s, t) => s + t.amount, 0);

    // Get the edit transaction's category type for filtering categories
    const editCatType = editTransaction?.subCategory.category.type || 'income';
    const editFilteredCategories = categories.filter(c => c.type === editCatType);

    return (
        <>
            <div className="animate-fade-in">
                <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <div>
                        <h1 className="page-title">수입/지출 관리</h1>
                        <p className="page-subtitle">거래 내역을 관리하세요</p>
                    </div>
                    <div style={{ display: 'flex', gap: 16, alignItems: 'center' }}>
                        <div className="month-selector">
                            <button className="month-btn" onClick={() => changeMonth(-1)}>
                                <ChevronLeft size={18} />
                            </button>
                            <span className="month-label">
                                {formatMonthYear(currentDate)}
                                <span style={{ display: 'block', fontSize: 11, color: 'var(--text-muted)', fontWeight: 400 }}>
                                    {formatFiscalMonthLabel(currentDate.getFullYear(), currentDate.getMonth() + 1)}
                                </span>
                            </span>
                            <button className="month-btn" onClick={() => changeMonth(1)}>
                                <ChevronRight size={18} />
                            </button>
                        </div>
                        <button className="btn btn-primary" onClick={openModal}>
                            <Plus size={18} />
                            거래 일괄 입력
                        </button>
                    </div>
                </div>

                {/* Search Bar */}
                <div className="search-filter-bar" style={{ marginBottom: 20 }}>
                    <div style={{ display: 'flex', gap: 12, alignItems: 'center', flex: 1 }}>
                        <div style={{ position: 'relative', flex: 1, maxWidth: 400 }}>
                            <Search size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                            <input
                                type="text"
                                className="form-input"
                                placeholder="내용, 기부자명 검색..."
                                value={searchText}
                                onChange={e => setSearchText(e.target.value)}
                                style={{ paddingLeft: 36 }}
                            />
                        </div>
                        <button
                            className={`btn btn-outline btn-sm ${showFilters ? 'active-filter' : ''}`}
                            onClick={() => setShowFilters(!showFilters)}
                        >
                            <Filter size={14} />
                            필터
                        </button>
                        {(searchText || filterAccountId || filterCategoryId) && (
                            <button
                                className="btn btn-outline btn-sm"
                                onClick={() => { setSearchText(''); setFilterAccountId(''); setFilterCategoryId(''); }}
                            >
                                <X size={14} /> 초기화
                            </button>
                        )}
                    </div>
                </div>

                {/* Filter Panel */}
                {showFilters && (
                    <div className="card" style={{ marginBottom: 20, padding: 16 }}>
                        <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
                            <div className="form-group" style={{ margin: 0, minWidth: 160 }}>
                                <label className="form-label">계좌</label>
                                <select className="form-select" value={filterAccountId} onChange={e => setFilterAccountId(e.target.value)}>
                                    <option value="">전체</option>
                                    {accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                                </select>
                            </div>
                            <div className="form-group" style={{ margin: 0, minWidth: 160 }}>
                                <label className="form-label">카테고리</label>
                                <select className="form-select" value={filterCategoryId} onChange={e => setFilterCategoryId(e.target.value)}>
                                    <option value="">전체</option>
                                    {categories.map(c => <option key={c.id} value={c.id}>{c.name} ({c.type === 'income' ? '수입' : '지출'})</option>)}
                                </select>
                            </div>
                        </div>
                    </div>
                )}

                {/* Quick Stats */}
                <div style={{ display: 'flex', gap: 16, marginBottom: 24 }}>
                    <div style={{
                        padding: '12px 20px',
                        background: 'rgba(0,230,118,0.08)',
                        borderRadius: 'var(--border-radius-sm)',
                        border: '1px solid rgba(0,230,118,0.2)',
                    }}>
                        <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>수입 합계</span>
                        <div className="amount-income" style={{ fontSize: 18, fontWeight: 700 }}>{formatKRW(totalIncome)}</div>
                    </div>
                    <div style={{
                        padding: '12px 20px',
                        background: 'rgba(255,82,82,0.08)',
                        borderRadius: 'var(--border-radius-sm)',
                        border: '1px solid rgba(255,82,82,0.2)',
                    }}>
                        <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>지출 합계</span>
                        <div className="amount-expense" style={{ fontSize: 18, fontWeight: 700 }}>{formatKRW(totalExpense)}</div>
                    </div>
                </div>

                {/* Split Transactions View */}
                {loading ? (
                    <div className="empty-state"><div className="empty-state-text">로딩 중...</div></div>
                ) : (
                    <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap', alignItems: 'flex-start' }}>
                        {/* Left: Expenses */}
                        <div className="card" style={{ flex: 1, minWidth: 400 }}>
                            <div className="card-header" style={{ borderBottom: '2px solid var(--expense-color, #ff5252)' }}>
                                <span className="card-title">
                                    지출 목록 ({expenseTransactions.length}건)
                                </span>
                                <span className="amount-expense" style={{ fontSize: 14, fontWeight: 700 }}>
                                    {formatKRW(totalExpense)}
                                </span>
                            </div>
                            {expenseTransactions.length === 0 ? (
                                <div className="empty-state" style={{ padding: 32 }}>
                                    <div className="empty-state-text" style={{ fontSize: 14 }}>지출 내역이 없습니다</div>
                                </div>
                            ) : (
                                <div className="table-container">
                                    <table className="data-table">
                                        <thead>
                                            <tr>
                                                <th>날짜</th>
                                                <th>계좌</th>
                                                <th>카테고리</th>
                                                <th>내용</th>
                                                <th>메모</th>
                                                <th style={{ textAlign: 'right' }}>금액</th>
                                                <th style={{ width: 70 }}></th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {expenseTransactions.map((tx) => (
                                                <tr key={tx.id}>
                                                    <td style={{ whiteSpace: 'nowrap', fontSize: 13 }}>
                                                        {new Date(tx.date).toLocaleDateString('ko-KR').slice(5)}
                                                    </td>
                                                    <td>
                                                        <span className="badge badge-account">{tx.account.name}</span>
                                                    </td>
                                                    <td>
                                                        <div style={{ fontSize: 13 }}>{tx.subCategory.category.name}</div>
                                                        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{tx.subCategory.name}</div>
                                                    </td>
                                                    <td style={{ fontSize: 13 }}>{tx.description || '-'}</td>
                                                    <td style={{ fontSize: 12, color: 'var(--text-muted)' }}>{tx.memo || '-'}</td>
                                                    <td style={{ textAlign: 'right' }} className="amount-expense">
                                                        -{formatKRW(tx.amount)}
                                                    </td>
                                                    <td>
                                                        <div style={{ display: 'flex', gap: 2 }}>
                                                            <button className="delete-btn" onClick={() => openEdit(tx)} title="수정">
                                                                <Edit3 size={14} />
                                                            </button>
                                                            <button className="delete-btn" onClick={() => handleDelete(tx.id)} title="삭제">
                                                                <Trash2 size={14} />
                                                            </button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>

                        {/* Right: Income */}
                        <div className="card" style={{ flex: 1, minWidth: 400 }}>
                            <div className="card-header" style={{ borderBottom: '2px solid var(--income-color, #00e676)' }}>
                                <span className="card-title">
                                    수입 목록 ({incomeTransactions.length}건)
                                </span>
                                <span className="amount-income" style={{ fontSize: 14, fontWeight: 700 }}>
                                    {formatKRW(totalIncome)}
                                </span>
                            </div>
                            {incomeTransactions.length === 0 ? (
                                <div className="empty-state" style={{ padding: 32 }}>
                                    <div className="empty-state-text" style={{ fontSize: 14 }}>수입 내역이 없습니다</div>
                                </div>
                            ) : (
                                <div className="table-container">
                                    <table className="data-table">
                                        <thead>
                                            <tr>
                                                <th>날짜</th>
                                                <th>카테고리</th>
                                                <th>기부자</th>
                                                <th>내용</th>
                                                <th style={{ textAlign: 'right' }}>금액</th>
                                                <th style={{ textAlign: 'center', width: 40 }} title="영수증">영</th>
                                                <th style={{ width: 70 }}></th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {incomeTransactions.map((tx) => (
                                                <tr key={tx.id}>
                                                    <td style={{ whiteSpace: 'nowrap', fontSize: 13 }}>
                                                        {new Date(tx.date).toLocaleDateString('ko-KR').slice(5)}
                                                    </td>
                                                    <td>
                                                        <div style={{ fontSize: 13 }}>{tx.subCategory.category.name}</div>
                                                        <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{tx.subCategory.name}</div>
                                                    </td>
                                                    <td>
                                                        {tx.donorName ? (
                                                            <span style={{ fontSize: 13 }}>
                                                                {tx.donorName}
                                                                {tx.member && <span style={{ fontSize: 10, color: 'var(--accent-primary)', marginLeft: 2 }}>✓</span>}
                                                            </span>
                                                        ) : <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>-</span>}
                                                    </td>
                                                    <td>
                                                        <div style={{ fontSize: 13 }}>{tx.description || '-'}</div>
                                                        {tx.memo && <div style={{ fontSize: 11, color: 'var(--text-muted)' }}>{tx.memo}</div>}
                                                    </td>
                                                    <td style={{ textAlign: 'right' }} className="amount-income">
                                                        +{formatKRW(tx.amount)}
                                                    </td>
                                                    <td style={{ textAlign: 'center' }}>
                                                        {tx.needsReceipt && <Receipt size={12} style={{ color: 'var(--accent-primary)' }} />}
                                                    </td>
                                                    <td>
                                                        <div style={{ display: 'flex', gap: 2 }}>
                                                            <button className="delete-btn" onClick={() => openEdit(tx)} title="수정">
                                                                <Edit3 size={14} />
                                                            </button>
                                                            <button className="delete-btn" onClick={() => handleDelete(tx.id)} title="삭제">
                                                                <Trash2 size={14} />
                                                            </button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>
                    </div>
                )}

                {toast && <div className={`toast ${toast.type}`}>{toast.msg}</div>}
            </div>

            {/* Batch Add Transaction Modal */}
            {showModal && (
                <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setShowModal(false); }}>
                    <div className="modal" style={{ maxWidth: 900 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
                            <h2 className="modal-title" style={{ margin: 0 }}>거래 일괄 입력</h2>
                            <button className="cat-action-btn" onClick={() => setShowModal(false)} style={{ opacity: 1 }}>
                                <X size={20} />
                            </button>
                        </div>
                        <form onSubmit={handleSubmit}>
                            {/* Common fields */}
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 20 }}>
                                <div className="form-group" style={{ margin: 0 }}>
                                    <label className="form-label">날짜</label>
                                    <input type="date" className="form-input" value={formDate} onChange={(e) => setFormDate(e.target.value)} required />
                                </div>
                                <div className="form-group" style={{ margin: 0 }}>
                                    <label className="form-label">계좌</label>
                                    <select className="form-select" value={formAccountId} onChange={(e) => setFormAccountId(e.target.value)} required>
                                        <option value="">선택하세요</option>
                                        {accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                                    </select>
                                </div>
                            </div>

                            <div className="form-group" style={{ marginBottom: 20 }}>
                                <label className="form-label">거래 유형</label>
                                <div className="type-toggle">
                                    <button type="button" className={`type-toggle-btn ${activeType === 'income' ? 'income-active' : ''}`}
                                        onClick={() => { setActiveType('income'); setLineItems(prev => prev.map(item => ({ ...item, subCategoryId: '' }))); }}>
                                        수입
                                    </button>
                                    <button type="button" className={`type-toggle-btn ${activeType === 'expense' ? 'expense-active' : ''}`}
                                        onClick={() => { setActiveType('expense'); setLineItems(prev => prev.map(item => ({ ...item, subCategoryId: '', donorName: '', needsReceipt: false, memberId: null }))); }}>
                                        지출
                                    </button>
                                </div>
                            </div>

                            {/* Line Items */}
                            <div className="batch-lines">
                                <div className="batch-line-header">
                                    <span style={{ flex: 2.5 }}>항목</span>
                                    {isIncomeType && <span style={{ flex: 1.5 }}>기부자</span>}
                                    <span style={{ flex: 1.2 }}>금액 (원)</span>
                                    <span style={{ flex: 1.5 }}>내용</span>
                                    <span style={{ flex: 1.5 }}>메모</span>
                                    {isIncomeType && <span style={{ width: 50, textAlign: 'center', fontSize: 11 }}>영수증</span>}
                                    <span style={{ width: 36 }}></span>
                                </div>
                                {lineItems.map((item) => (
                                    <div className="batch-line-row" key={item.key}>
                                        <select className="form-select" style={{ flex: 2.5 }}
                                            value={item.subCategoryId}
                                            onChange={(e) => updateLine(item.key, 'subCategoryId', e.target.value)}>
                                            <option value="">항목을 선택하세요</option>
                                            {filteredCategories.map(c => (
                                                <optgroup key={c.id} label={c.name}>
                                                    {c.subCategories.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                                                </optgroup>
                                            ))}
                                        </select>
                                        {isIncomeType && (
                                            <div style={{ flex: 1.5, position: 'relative' }} ref={activeAutocomplete === item.key ? autocompleteRef : undefined}>
                                                <input
                                                    type="text"
                                                    className="form-input"
                                                    placeholder="이름"
                                                    value={item.donorName}
                                                    onChange={(e) => handleDonorNameChange(item.key, e.target.value)}
                                                    onFocus={() => {
                                                        if (item.donorName.length > 0) {
                                                            setSuggestions(members.filter(m => m.name.includes(item.donorName)));
                                                            setActiveAutocomplete(item.key);
                                                        }
                                                    }}
                                                />
                                                {activeAutocomplete === item.key && suggestions.length > 0 && (
                                                    <div className="autocomplete-dropdown">
                                                        {suggestions.map(m => (
                                                            <div key={m.id} className="autocomplete-item"
                                                                onClick={() => selectMember(item.key, m)}>
                                                                {m.name}
                                                                {item.memberId === m.id && <span className="autocomplete-matched">✓ 매칭</span>}
                                                            </div>
                                                        ))}
                                                    </div>
                                                )}
                                                {item.memberId && (
                                                    <div className="autocomplete-badge">교인 매칭됨</div>
                                                )}
                                            </div>
                                        )}
                                        <input type="number" className="form-input" style={{ flex: 1.2 }}
                                            placeholder="0" min="0" value={item.amount}
                                            onChange={(e) => updateLine(item.key, 'amount', e.target.value)} />
                                        <input type="text" className="form-input" style={{ flex: 1.5 }}
                                            placeholder="내용" value={item.description}
                                            onChange={(e) => updateLine(item.key, 'description', e.target.value)} />
                                        <input type="text" className="form-input" style={{ flex: 1.5 }}
                                            placeholder="메모" value={item.memo}
                                            onChange={(e) => updateLine(item.key, 'memo', e.target.value)} />
                                        {isIncomeType && (
                                            <div style={{ width: 50, display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
                                                <input type="checkbox" className="receipt-checkbox"
                                                    checked={item.needsReceipt}
                                                    onChange={(e) => updateLine(item.key, 'needsReceipt', e.target.checked)} />
                                            </div>
                                        )}
                                        <button type="button" className="cat-action-btn danger"
                                            style={{ opacity: lineItems.length > 1 ? 1 : 0.3, flexShrink: 0 }}
                                            onClick={() => removeLine(item.key)}
                                            disabled={lineItems.length <= 1}>
                                            <Trash2 size={15} />
                                        </button>
                                    </div>
                                ))}
                                <button type="button" className="batch-add-row-btn" onClick={addLine}>
                                    <Plus size={15} /> 항목 추가
                                </button>
                            </div>

                            {/* Summary + Submit */}
                            <div className="batch-footer">
                                <div className="batch-summary">
                                    <span>유효 항목: <strong>{validItems.length}건</strong></span>
                                    <span>합계: <strong className={activeType === 'income' ? 'amount-income' : 'amount-expense'}>{formatKRW(batchTotal)}</strong></span>
                                    {isIncomeType && (
                                        <span>영수증 발급: <strong>{validItems.filter(i => i.needsReceipt).length}건</strong></span>
                                    )}
                                </div>
                                <div className="modal-actions" style={{ marginTop: 0 }}>
                                    <button type="button" className="btn btn-outline" onClick={() => setShowModal(false)}>취소</button>
                                    <button type="submit"
                                        className={`btn ${activeType === 'income' ? 'btn-success' : 'btn-danger'}`}
                                        disabled={submitting || validItems.length === 0}>
                                        {submitting ? '처리 중...' : `${validItems.length}건 일괄 등록`}
                                    </button>
                                </div>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Edit Transaction Modal */}
            {editTransaction && (
                <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setEditTransaction(null); }}>
                    <div className="modal" style={{ maxWidth: 520 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
                            <h2 className="modal-title" style={{ margin: 0 }}>거래 수정</h2>
                            <button className="cat-action-btn" onClick={() => setEditTransaction(null)} style={{ opacity: 1 }}>
                                <X size={20} />
                            </button>
                        </div>
                        <form onSubmit={handleEditSubmit}>
                            <div className="form-row">
                                <div className="form-group">
                                    <label className="form-label">날짜</label>
                                    <input type="date" className="form-input" value={editDate} onChange={e => setEditDate(e.target.value)} required />
                                </div>
                                <div className="form-group">
                                    <label className="form-label">금액 (원)</label>
                                    <input type="number" className="form-input" value={editAmount} onChange={e => setEditAmount(e.target.value)} min="0" required />
                                </div>
                            </div>
                            <div className="form-row">
                                <div className="form-group">
                                    <label className="form-label">계좌</label>
                                    <select className="form-select" value={editAccountId} onChange={e => setEditAccountId(e.target.value)} required>
                                        {accounts.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
                                    </select>
                                </div>
                                <div className="form-group">
                                    <label className="form-label">항목</label>
                                    <select className="form-select" value={editSubCategoryId} onChange={e => setEditSubCategoryId(e.target.value)} required>
                                        {editFilteredCategories.map(c => (
                                            <optgroup key={c.id} label={c.name}>
                                                {c.subCategories.map(s => <option key={s.id} value={s.id}>{s.name}</option>)}
                                            </optgroup>
                                        ))}
                                    </select>
                                </div>
                            </div>
                            <div className="form-row">
                                <div className="form-group">
                                    <label className="form-label">내용</label>
                                    <input type="text" className="form-input" value={editDescription} onChange={e => setEditDescription(e.target.value)} placeholder="내용" />
                                </div>
                                <div className="form-group">
                                    <label className="form-label">메모 (적요)</label>
                                    <input type="text" className="form-input" value={editMemo} onChange={e => setEditMemo(e.target.value)} placeholder="메모" />
                                </div>
                            </div>
                            {editCatType === 'income' && (
                                <>
                                    <div className="form-row">
                                        <div className="form-group">
                                            <label className="form-label">기부자</label>
                                            <input type="text" className="form-input" value={editDonorName} onChange={e => setEditDonorName(e.target.value)} placeholder="이름" />
                                        </div>
                                        <div className="form-group">
                                            <label className="form-label">영수증 발급</label>
                                            <div style={{ paddingTop: 8 }}>
                                                <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer', fontSize: 14 }}>
                                                    <input type="checkbox" className="receipt-checkbox" checked={editNeedsReceipt} onChange={e => setEditNeedsReceipt(e.target.checked)} />
                                                    기부금영수증 발급
                                                </label>
                                            </div>
                                        </div>
                                    </div>
                                </>
                            )}
                            <div className="modal-actions">
                                <button type="button" className="btn btn-outline" onClick={() => setEditTransaction(null)}>취소</button>
                                <button type="submit" className="btn btn-primary">수정 저장</button>
                            </div>
                        </form>
                    </div>
                </div>
            )}
        </>
    );
}
