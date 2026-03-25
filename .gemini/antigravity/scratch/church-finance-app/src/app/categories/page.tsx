'use client';

import { useEffect, useState, useCallback } from 'react';
import { Plus, Trash2, Edit3, Check, X, ChevronDown, ChevronRight, FolderOpen } from 'lucide-react';

interface SubCategory {
    id: number;
    name: string;
    sortOrder: number;
    _count?: { transactions: number };
}

interface Category {
    id: number;
    name: string;
    type: string;
    sortOrder: number;
    subCategories: SubCategory[];
}

export default function CategoriesPage() {
    const [categories, setCategories] = useState<Category[]>([]);
    const [loading, setLoading] = useState(true);
    const [activeType, setActiveType] = useState<'income' | 'expense'>('income');
    const [toast, setToast] = useState<{ msg: string; type: string } | null>(null);

    // Expand/collapse state
    const [expandedIds, setExpandedIds] = useState<Set<number>>(new Set());

    // Add category form
    const [showAddCategory, setShowAddCategory] = useState(false);
    const [newCategoryName, setNewCategoryName] = useState('');

    // Add subcategory form
    const [addSubCatId, setAddSubCatId] = useState<number | null>(null);
    const [newSubCatName, setNewSubCatName] = useState('');

    // Edit state
    const [editingCat, setEditingCat] = useState<{ id: number; name: string } | null>(null);
    const [editingSubCat, setEditingSubCat] = useState<{ id: number; name: string } | null>(null);

    const showToast = (msg: string, type: string) => {
        setToast({ msg, type });
        setTimeout(() => setToast(null), 3000);
    };

    const fetchCategories = useCallback(async () => {
        const res = await fetch('/api/categories');
        const data = await res.json();
        setCategories(data);
        setLoading(false);
    }, []);

    useEffect(() => {
        fetchCategories();
    }, [fetchCategories]);

    const filteredCategories = categories.filter(c => c.type === activeType);

    const toggleExpand = (id: number) => {
        setExpandedIds(prev => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
    };

    // ---- Category CRUD ----
    const handleAddCategory = async () => {
        if (!newCategoryName.trim()) return;
        const res = await fetch('/api/categories', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: newCategoryName.trim(), type: activeType, sortOrder: filteredCategories.length }),
        });
        if (res.ok) {
            showToast('카테고리가 추가되었습니다', 'success');
            setNewCategoryName('');
            setShowAddCategory(false);
            fetchCategories();
        } else {
            const err = await res.json();
            showToast(err.error || '추가 실패', 'error');
        }
    };

    const handleUpdateCategory = async (id: number) => {
        if (!editingCat || !editingCat.name.trim()) return;
        const res = await fetch(`/api/categories/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: editingCat.name.trim() }),
        });
        if (res.ok) {
            showToast('카테고리가 수정되었습니다', 'success');
            setEditingCat(null);
            fetchCategories();
        } else {
            const err = await res.json();
            showToast(err.error || '수정 실패', 'error');
        }
    };

    const handleDeleteCategory = async (id: number, name: string) => {
        if (!confirm(`"${name}" 카테고리를 삭제하시겠습니까?\n하위 세부 항목도 모두 삭제됩니다.`)) return;
        const res = await fetch(`/api/categories/${id}`, { method: 'DELETE' });
        if (res.ok) {
            showToast('카테고리가 삭제되었습니다', 'success');
            fetchCategories();
        } else {
            const err = await res.json();
            showToast(err.error || '삭제 실패', 'error');
        }
    };

    // ---- SubCategory CRUD ----
    const handleAddSubCategory = async (categoryId: number) => {
        if (!newSubCatName.trim()) return;
        const cat = categories.find(c => c.id === categoryId);
        const res = await fetch(`/api/categories/${categoryId}/subcategories`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: newSubCatName.trim(), sortOrder: cat?.subCategories.length ?? 0 }),
        });
        if (res.ok) {
            showToast('세부 항목이 추가되었습니다', 'success');
            setNewSubCatName('');
            setAddSubCatId(null);
            fetchCategories();
        } else {
            const err = await res.json();
            showToast(err.error || '추가 실패', 'error');
        }
    };

    const handleUpdateSubCategory = async (id: number) => {
        if (!editingSubCat || !editingSubCat.name.trim()) return;
        const res = await fetch(`/api/subcategories/${id}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name: editingSubCat.name.trim() }),
        });
        if (res.ok) {
            showToast('세부 항목이 수정되었습니다', 'success');
            setEditingSubCat(null);
            fetchCategories();
        } else {
            const err = await res.json();
            showToast(err.error || '수정 실패', 'error');
        }
    };

    const handleDeleteSubCategory = async (id: number, name: string) => {
        if (!confirm(`"${name}" 세부 항목을 삭제하시겠습니까?`)) return;
        const res = await fetch(`/api/subcategories/${id}`, { method: 'DELETE' });
        if (res.ok) {
            showToast('세부 항목이 삭제되었습니다', 'success');
            fetchCategories();
        } else {
            const err = await res.json();
            showToast(err.error || '삭제 실패', 'error');
        }
    };

    if (loading) {
        return (
            <div className="animate-fade-in">
                <div className="page-header">
                    <h1 className="page-title">카테고리 관리</h1>
                    <p className="page-subtitle">로딩 중...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="animate-fade-in">
            <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <div>
                    <h1 className="page-title">카테고리 관리</h1>
                    <p className="page-subtitle">수입/지출 카테고리와 세부 항목을 관리하세요</p>
                </div>
                <button className="btn btn-primary" onClick={() => { setShowAddCategory(true); setNewCategoryName(''); }}>
                    <Plus size={18} />
                    카테고리 추가
                </button>
            </div>

            {/* Type Tabs */}
            <div className="tabs" style={{ maxWidth: 300 }}>
                <button
                    className={`tab ${activeType === 'income' ? 'active' : ''}`}
                    onClick={() => setActiveType('income')}
                >
                    수입
                </button>
                <button
                    className={`tab ${activeType === 'expense' ? 'active' : ''}`}
                    onClick={() => setActiveType('expense')}
                >
                    지출
                </button>
            </div>

            {/* Add Category Inline Form */}
            {showAddCategory && (
                <div className="cat-add-form card" style={{ marginBottom: 20 }}>
                    <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                        <span className={`badge ${activeType === 'income' ? 'badge-income' : 'badge-expense'}`}>
                            {activeType === 'income' ? '수입' : '지출'}
                        </span>
                        <input
                            type="text"
                            className="form-input"
                            placeholder="새 카테고리 이름"
                            value={newCategoryName}
                            onChange={e => setNewCategoryName(e.target.value)}
                            onKeyDown={e => { if (e.key === 'Enter') handleAddCategory(); if (e.key === 'Escape') setShowAddCategory(false); }}
                            autoFocus
                            style={{ flex: 1 }}
                        />
                        <button className="btn btn-success btn-sm" onClick={handleAddCategory}>
                            <Check size={16} /> 추가
                        </button>
                        <button className="btn btn-outline btn-sm" onClick={() => setShowAddCategory(false)}>
                            <X size={16} />
                        </button>
                    </div>
                </div>
            )}

            {/* Category List */}
            {filteredCategories.length === 0 ? (
                <div className="card">
                    <div className="empty-state">
                        <FolderOpen size={48} style={{ opacity: 0.3, marginBottom: 16 }} />
                        <div className="empty-state-text">
                            {activeType === 'income' ? '수입' : '지출'} 카테고리가 없습니다
                        </div>
                        <button
                            className="btn btn-primary"
                            style={{ marginTop: 16 }}
                            onClick={() => { setShowAddCategory(true); setNewCategoryName(''); }}
                        >
                            <Plus size={16} /> 첫 번째 카테고리 추가
                        </button>
                    </div>
                </div>
            ) : (
                <div className="cat-list">
                    {filteredCategories.map(cat => {
                        const isExpanded = expandedIds.has(cat.id);
                        const totalTx = cat.subCategories.reduce((s, sc) => s + (sc._count?.transactions ?? 0), 0);

                        return (
                            <div key={cat.id} className="cat-item card">
                                {/* Category Header */}
                                <div className="cat-header" onClick={() => toggleExpand(cat.id)}>
                                    <div className="cat-header-left">
                                        <span className="cat-chevron">
                                            {isExpanded ? <ChevronDown size={18} /> : <ChevronRight size={18} />}
                                        </span>
                                        {editingCat?.id === cat.id ? (
                                            <input
                                                type="text"
                                                className="form-input cat-edit-input"
                                                value={editingCat.name}
                                                onChange={e => setEditingCat({ ...editingCat, name: e.target.value })}
                                                onKeyDown={e => {
                                                    if (e.key === 'Enter') handleUpdateCategory(cat.id);
                                                    if (e.key === 'Escape') setEditingCat(null);
                                                }}
                                                onClick={e => e.stopPropagation()}
                                                autoFocus
                                            />
                                        ) : (
                                            <span className="cat-name">{cat.name}</span>
                                        )}
                                        <span className="cat-count">{cat.subCategories.length}개 항목</span>
                                        {totalTx > 0 && <span className="cat-tx-count">{totalTx}건 거래</span>}
                                    </div>
                                    <div className="cat-actions" onClick={e => e.stopPropagation()}>
                                        {editingCat?.id === cat.id ? (
                                            <>
                                                <button className="cat-action-btn save" onClick={() => handleUpdateCategory(cat.id)} title="저장">
                                                    <Check size={16} />
                                                </button>
                                                <button className="cat-action-btn" onClick={() => setEditingCat(null)} title="취소">
                                                    <X size={16} />
                                                </button>
                                            </>
                                        ) : (
                                            <>
                                                <button className="cat-action-btn" onClick={() => setEditingCat({ id: cat.id, name: cat.name })} title="수정">
                                                    <Edit3 size={15} />
                                                </button>
                                                <button className="cat-action-btn danger" onClick={() => handleDeleteCategory(cat.id, cat.name)} title="삭제">
                                                    <Trash2 size={15} />
                                                </button>
                                            </>
                                        )}
                                    </div>
                                </div>

                                {/* Subcategories */}
                                {isExpanded && (
                                    <div className="subcat-list">
                                        {cat.subCategories.map(sub => (
                                            <div key={sub.id} className="subcat-item">
                                                <div className="subcat-left">
                                                    <span className="subcat-dot" />
                                                    {editingSubCat?.id === sub.id ? (
                                                        <input
                                                            type="text"
                                                            className="form-input cat-edit-input"
                                                            value={editingSubCat.name}
                                                            onChange={e => setEditingSubCat({ ...editingSubCat, name: e.target.value })}
                                                            onKeyDown={e => {
                                                                if (e.key === 'Enter') handleUpdateSubCategory(sub.id);
                                                                if (e.key === 'Escape') setEditingSubCat(null);
                                                            }}
                                                            autoFocus
                                                        />
                                                    ) : (
                                                        <span className="subcat-name">{sub.name}</span>
                                                    )}
                                                    {(sub._count?.transactions ?? 0) > 0 && (
                                                        <span className="subcat-tx-count">{sub._count?.transactions}건</span>
                                                    )}
                                                </div>
                                                <div className="cat-actions">
                                                    {editingSubCat?.id === sub.id ? (
                                                        <>
                                                            <button className="cat-action-btn save" onClick={() => handleUpdateSubCategory(sub.id)} title="저장">
                                                                <Check size={14} />
                                                            </button>
                                                            <button className="cat-action-btn" onClick={() => setEditingSubCat(null)} title="취소">
                                                                <X size={14} />
                                                            </button>
                                                        </>
                                                    ) : (
                                                        <>
                                                            <button className="cat-action-btn" onClick={() => setEditingSubCat({ id: sub.id, name: sub.name })} title="수정">
                                                                <Edit3 size={14} />
                                                            </button>
                                                            <button className="cat-action-btn danger" onClick={() => handleDeleteSubCategory(sub.id, sub.name)} title="삭제">
                                                                <Trash2 size={14} />
                                                            </button>
                                                        </>
                                                    )}
                                                </div>
                                            </div>
                                        ))}

                                        {/* Add subcategory form or button */}
                                        {addSubCatId === cat.id ? (
                                            <div className="subcat-add-form">
                                                <span className="subcat-dot" />
                                                <input
                                                    type="text"
                                                    className="form-input cat-edit-input"
                                                    placeholder="새 세부 항목 이름"
                                                    value={newSubCatName}
                                                    onChange={e => setNewSubCatName(e.target.value)}
                                                    onKeyDown={e => {
                                                        if (e.key === 'Enter') handleAddSubCategory(cat.id);
                                                        if (e.key === 'Escape') { setAddSubCatId(null); setNewSubCatName(''); }
                                                    }}
                                                    autoFocus
                                                />
                                                <button className="cat-action-btn save" onClick={() => handleAddSubCategory(cat.id)}>
                                                    <Check size={14} />
                                                </button>
                                                <button className="cat-action-btn" onClick={() => { setAddSubCatId(null); setNewSubCatName(''); }}>
                                                    <X size={14} />
                                                </button>
                                            </div>
                                        ) : (
                                            <button
                                                className="subcat-add-btn"
                                                onClick={() => { setAddSubCatId(cat.id); setNewSubCatName(''); }}
                                            >
                                                <Plus size={14} />
                                                세부 항목 추가
                                            </button>
                                        )}
                                    </div>
                                )}
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Toast */}
            {toast && (
                <div className={`toast ${toast.type}`}>
                    {toast.msg}
                </div>
            )}
        </div>
    );
}
