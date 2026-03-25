'use client';

import { useEffect, useState } from 'react';
import { Plus, Trash2, Edit3, Save, X, Users, Link2, Unlink, Globe, Flag } from 'lucide-react';

interface Member {
    id: number;
    name: string;
    memberType: string;
    residentNumber: string;
    phone: string;
    address: string;
    postalCode: string;
    memo: string;
    birthDate: string;
    department: string;
    grade: string;
    maritalStatus: string;
    faithLevel: string;
    faithYears: string;
    email: string;
    emergencyContact: string;
    homeAddress: string;
    previousChurch: string;
    position: string;
    leader: string;
    cell: string;
    servicePreference: string;
    familyGroupId: number | null;
}

interface FamilyGroup {
    familyGroupId: number;
    representative: { id: number; name: string };
    members: { id: number; name: string }[];
}

const EMPTY_FORM = {
    name: '', memberType: 'korean', residentNumber: '', phone: '', address: '', postalCode: '', memo: '',
    birthDate: '', department: '', grade: '', maritalStatus: '', faithLevel: '', faithYears: '',
    email: '', emergencyContact: '', homeAddress: '', previousChurch: '', position: '',
    leader: '', cell: '', servicePreference: '',
};

export default function MembersPage() {
    const [members, setMembers] = useState<Member[]>([]);
    const [loading, setLoading] = useState(true);
    const [showModal, setShowModal] = useState(false);
    const [showFamilyModal, setShowFamilyModal] = useState(false);
    const [editingId, setEditingId] = useState<number | null>(null);
    const [search, setSearch] = useState('');
    const [toast, setToast] = useState<{ msg: string; type: string } | null>(null);
    const [familyGroups, setFamilyGroups] = useState<FamilyGroup[]>([]);
    const [selectedForFamily, setSelectedForFamily] = useState<number[]>([]);
    const [representativeId, setRepresentativeId] = useState<number | null>(null);
    const [activeTab, setActiveTab] = useState<'korean' | 'international'>('korean');

    const [form, setForm] = useState({ ...EMPTY_FORM });

    const showToast = (msg: string, type: string) => {
        setToast({ msg, type });
        setTimeout(() => setToast(null), 3000);
    };

    const fetchMembers = async () => {
        setLoading(true);
        const res = await fetch('/api/members');
        setMembers(await res.json());
        setLoading(false);
    };

    const fetchFamilyGroups = async () => {
        try {
            const res = await fetch('/api/members/family-group');
            setFamilyGroups(await res.json());
        } catch { /* ignore */ }
    };

    useEffect(() => { fetchMembers(); fetchFamilyGroups(); }, []);

    const resetForm = () => { setForm({ ...EMPTY_FORM }); setEditingId(null); };

    const openAdd = () => { resetForm(); setForm(f => ({ ...f, memberType: activeTab })); setShowModal(true); };
    const openEdit = (m: Member) => {
        setForm({
            name: m.name, memberType: m.memberType || 'korean', residentNumber: m.residentNumber,
            phone: m.phone, address: m.address, postalCode: m.postalCode, memo: m.memo,
            birthDate: m.birthDate, department: m.department, grade: m.grade,
            maritalStatus: m.maritalStatus, faithLevel: m.faithLevel, faithYears: m.faithYears,
            email: m.email, emergencyContact: m.emergencyContact, homeAddress: m.homeAddress,
            previousChurch: m.previousChurch, position: m.position, leader: m.leader,
            cell: m.cell, servicePreference: m.servicePreference,
        });
        setEditingId(m.id);
        setShowModal(true);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!form.name) return;
        try {
            const url = editingId ? `/api/members/${editingId}` : '/api/members';
            const method = editingId ? 'PUT' : 'POST';
            const res = await fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(form) });
            if (res.ok) {
                showToast(editingId ? '교인 정보가 수정되었습니다' : '교인이 등록되었습니다', 'success');
                setShowModal(false); resetForm(); fetchMembers();
            }
        } catch { showToast('오류가 발생했습니다', 'error'); }
    };

    const handleDelete = async (id: number, name: string) => {
        if (!confirm(`'${name}' 교인을 삭제하시겠습니까?`)) return;
        try {
            const res = await fetch(`/api/members/${id}`, { method: 'DELETE' });
            if (res.ok) { showToast('교인이 삭제되었습니다', 'success'); fetchMembers(); fetchFamilyGroups(); }
        } catch { showToast('삭제에 실패했습니다', 'error'); }
    };

    const openFamilyModal = () => { setSelectedForFamily([]); setRepresentativeId(null); setShowFamilyModal(true); };
    const toggleFamilySelect = (id: number) => setSelectedForFamily(p => p.includes(id) ? p.filter(x => x !== id) : [...p, id]);

    const handleCreateFamilyGroup = async () => {
        if (selectedForFamily.length < 2) { showToast('2명 이상 선택해주세요', 'error'); return; }
        if (!representativeId) { showToast('대표자를 선택해주세요', 'error'); return; }
        try {
            const res = await fetch('/api/members/family-group', {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ representativeId, memberIds: selectedForFamily }),
            });
            if (res.ok) { showToast('가족 그룹이 설정되었습니다', 'success'); setShowFamilyModal(false); fetchMembers(); fetchFamilyGroups(); }
        } catch { showToast('오류가 발생했습니다', 'error'); }
    };

    const handleRemoveFamilyGroup = async (familyGroupId: number) => {
        if (!confirm('가족 그룹을 해제하시겠습니까?')) return;
        try {
            const res = await fetch('/api/members/family-group', {
                method: 'DELETE', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ familyGroupId }),
            });
            if (res.ok) { showToast('가족 그룹이 해제되었습니다', 'success'); fetchMembers(); fetchFamilyGroups(); }
        } catch { showToast('오류가 발생했습니다', 'error'); }
    };

    const getMemberFamilyGroup = (memberId: number): FamilyGroup | undefined =>
        familyGroups.find(g => g.members.some(m => m.id === memberId));

    const filtered = members.filter(m => {
        const typeMatch = (m.memberType || 'korean') === activeTab;
        const searchMatch = search === '' || m.name.includes(search) || m.phone.includes(search);
        return typeMatch && searchMatch;
    });

    const koreanCount = members.filter(m => (m.memberType || 'korean') === 'korean').length;
    const intlCount = members.filter(m => m.memberType === 'international').length;

    const thS: React.CSSProperties = { padding: '8px 12px', fontWeight: 600, borderBottom: '1px solid var(--border-color)', fontSize: 13, whiteSpace: 'nowrap' };
    const tdS: React.CSSProperties = { padding: '8px 12px', borderBottom: '1px solid var(--border-color)', fontSize: 13 };
    const inputS: React.CSSProperties = {
        width: '100%', padding: '8px 12px', borderRadius: 8, border: '1.5px solid var(--border-color)',
        background: 'var(--bg-secondary)', color: 'var(--text-primary)', fontSize: 14, outline: 'none',
    };
    const labelS: React.CSSProperties = { fontSize: 12, fontWeight: 600, color: 'var(--text-muted)', marginBottom: 4, display: 'block' };

    return (
        <>
            <div className="animate-fade-in">
                <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <div>
                        <h1 className="page-title">교인 명부</h1>
                        <p className="page-subtitle">교인 등록 카드 정보 관리 · 한국인/유학생 분류</p>
                    </div>
                    <div style={{ display: 'flex', gap: 8 }}>
                        <button className="btn" onClick={openFamilyModal} style={{
                            display: 'flex', alignItems: 'center', gap: 6, padding: '8px 14px',
                            background: 'rgba(108,99,255,0.08)', border: '1px solid rgba(108,99,255,0.3)',
                            borderRadius: 8, color: 'var(--accent-primary)', cursor: 'pointer', fontWeight: 600,
                        }}>
                            <Link2 size={16} /> 가족 묶기
                        </button>
                        <button className="btn btn-primary" onClick={openAdd}><Plus size={18} /> 교인 등록</button>
                    </div>
                </div>

                {/* Family Groups */}
                {familyGroups.length > 0 && (
                    <div style={{ marginBottom: 20 }}>
                        <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8, color: 'var(--text-muted)' }}>
                            <Users size={14} style={{ verticalAlign: 'middle', marginRight: 4 }} /> 가족 그룹 ({familyGroups.length}그룹)
                        </div>
                        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
                            {familyGroups.map(g => (
                                <div key={g.familyGroupId} style={{
                                    padding: '8px 14px', borderRadius: 8,
                                    background: 'rgba(108,99,255,0.06)', border: '1px solid rgba(108,99,255,0.2)',
                                    display: 'flex', alignItems: 'center', gap: 8, fontSize: 13,
                                }}>
                                    <span style={{ fontWeight: 600 }}>{g.representative.name}</span>
                                    <span style={{ color: 'var(--text-muted)' }}>({g.members.map(m => m.name).join(', ')})</span>
                                    <button onClick={() => handleRemoveFamilyGroup(g.familyGroupId)}
                                        style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--accent-danger)', padding: 2 }}
                                        title="그룹 해제"><Unlink size={14} /></button>
                                </div>
                            ))}
                        </div>
                    </div>
                )}

                {/* Tab + Search */}
                <div style={{ display: 'flex', gap: 8, marginBottom: 16, alignItems: 'center' }}>
                    <button onClick={() => setActiveTab('korean')} style={{
                        padding: '8px 20px', borderRadius: 10, border: 'none', cursor: 'pointer',
                        fontWeight: 600, fontSize: 14, display: 'flex', alignItems: 'center', gap: 6,
                        background: activeTab === 'korean' ? 'linear-gradient(135deg, var(--accent-primary), #818cf8)' : 'var(--bg-secondary)',
                        color: activeTab === 'korean' ? 'white' : 'var(--text-muted)',
                        transition: 'all 0.2s',
                    }}>
                        <Flag size={15} /> 한국인 ({koreanCount})
                    </button>
                    <button onClick={() => setActiveTab('international')} style={{
                        padding: '8px 20px', borderRadius: 10, border: 'none', cursor: 'pointer',
                        fontWeight: 600, fontSize: 14, display: 'flex', alignItems: 'center', gap: 6,
                        background: activeTab === 'international' ? 'linear-gradient(135deg, #f59e0b, #fbbf24)' : 'var(--bg-secondary)',
                        color: activeTab === 'international' ? 'white' : 'var(--text-muted)',
                        transition: 'all 0.2s',
                    }}>
                        <Globe size={15} /> 유학생 ({intlCount})
                    </button>
                    <div style={{ flex: 1 }} />
                    <input type="text" className="form-input" placeholder="이름 또는 전화번호로 검색..."
                        value={search} onChange={(e) => setSearch(e.target.value)} style={{ maxWidth: 300 }} />
                </div>

                {/* Members Table */}
                <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
                    <div style={{
                        padding: '12px 20px',
                        background: activeTab === 'korean'
                            ? 'linear-gradient(135deg, rgba(99,102,241,0.12), rgba(99,102,241,0.04))'
                            : 'linear-gradient(135deg, rgba(245,158,11,0.12), rgba(245,158,11,0.04))',
                        borderBottom: `2px solid ${activeTab === 'korean' ? 'var(--accent-primary)' : '#f59e0b'}`,
                        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                    }}>
                        <span style={{ fontWeight: 700, fontSize: 15, color: activeTab === 'korean' ? 'var(--accent-primary)' : '#f59e0b' }}>
                            <Users size={16} style={{ verticalAlign: 'middle', marginRight: 6 }} />
                            {activeTab === 'korean' ? '한국인' : '유학생'} 목록 ({filtered.length}명)
                        </span>
                    </div>
                    {loading ? (
                        <div className="empty-state"><div className="empty-state-text">로딩 중...</div></div>
                    ) : filtered.length === 0 ? (
                        <div className="empty-state">
                            <div className="empty-state-text">등록된 교인이 없습니다</div>
                            <button className="btn btn-primary" style={{ marginTop: 16 }} onClick={openAdd}><Plus size={16} /> 교인 등록하기</button>
                        </div>
                    ) : (
                        <div style={{ overflowX: 'auto' }}>
                            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                                <thead>
                                    <tr style={{ background: 'var(--bg-secondary)' }}>
                                        <th style={{ ...thS, textAlign: 'left' }}>이름</th>
                                        <th style={{ ...thS, textAlign: 'center' }}>생년월일</th>
                                        <th style={{ ...thS, textAlign: 'left' }}>학과</th>
                                        <th style={{ ...thS, textAlign: 'center' }}>학년</th>
                                        <th style={{ ...thS, textAlign: 'center' }}>전화번호</th>
                                        <th style={{ ...thS, textAlign: 'center' }}>결혼</th>
                                        <th style={{ ...thS, textAlign: 'center' }}>신급</th>
                                        <th style={{ ...thS, textAlign: 'center' }}>신앙년수</th>
                                        <th style={{ ...thS, textAlign: 'left' }}>주소</th>
                                        <th style={{ ...thS, textAlign: 'left' }}>이메일</th>
                                        <th style={{ ...thS, textAlign: 'left' }}>셀</th>
                                        <th style={{ ...thS, textAlign: 'center', width: 70 }}>관리</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {filtered.map((m, i) => {
                                        const fg = getMemberFamilyGroup(m.id);
                                        return (
                                            <tr key={m.id} style={{
                                                background: i % 2 === 0 ? 'transparent' : 'var(--bg-secondary)',
                                            }}>
                                                <td style={{ ...tdS, fontWeight: 600, whiteSpace: 'nowrap' }}>
                                                    {m.name}
                                                    {fg && (
                                                        <span style={{
                                                            fontSize: 10, padding: '1px 6px', borderRadius: 8, marginLeft: 4,
                                                            background: 'rgba(108,99,255,0.1)', color: 'var(--accent-primary)', fontWeight: 600,
                                                        }}>{fg.representative.name} 가족</span>
                                                    )}
                                                </td>
                                                <td style={{ ...tdS, textAlign: 'center', whiteSpace: 'nowrap' }}>{m.birthDate || '-'}</td>
                                                <td style={{ ...tdS, whiteSpace: 'nowrap' }}>{m.department || '-'}</td>
                                                <td style={{ ...tdS, textAlign: 'center' }}>{m.grade || '-'}</td>
                                                <td style={{ ...tdS, textAlign: 'center', whiteSpace: 'nowrap' }}>{m.phone || '-'}</td>
                                                <td style={{ ...tdS, textAlign: 'center' }}>{m.maritalStatus || '-'}</td>
                                                <td style={{ ...tdS, textAlign: 'center' }}>{m.faithLevel || '-'}</td>
                                                <td style={{ ...tdS, textAlign: 'center' }}>{m.faithYears || '-'}</td>
                                                <td style={{ ...tdS, maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                    {m.address || '-'}
                                                </td>
                                                <td style={{ ...tdS, maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 12 }}>
                                                    {m.email || '-'}
                                                </td>
                                                <td style={{ ...tdS }}>{m.cell || '-'}</td>
                                                <td style={{ ...tdS, textAlign: 'center' }}>
                                                    <div style={{ display: 'flex', gap: 4, justifyContent: 'center' }}>
                                                        <button className="cat-action-btn" onClick={() => openEdit(m)} title="수정"><Edit3 size={14} /></button>
                                                        <button className="cat-action-btn danger" onClick={() => handleDelete(m.id, m.name)} title="삭제"><Trash2 size={14} /></button>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </div>
                    )}
                </div>

                {toast && <div className={`toast ${toast.type}`}>{toast.msg}</div>}
            </div>

            {/* Add/Edit Modal */}
            {showModal && (
                <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setShowModal(false); }}>
                    <div className="modal" style={{ maxWidth: 700, maxHeight: '90vh', overflowY: 'auto' }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
                            <h2 className="modal-title" style={{ margin: 0 }}>
                                {editingId ? '교인 정보 수정' : '교인 등록'}
                            </h2>
                            <button className="cat-action-btn" onClick={() => setShowModal(false)} style={{ opacity: 1 }}><X size={20} /></button>
                        </div>
                        <form onSubmit={handleSubmit}>
                            {/* Row 1: Name & Type */}
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 12 }}>
                                <div>
                                    <label style={labelS}>이름 *</label>
                                    <input type="text" required style={inputS} value={form.name}
                                        onChange={(e) => setForm(f => ({ ...f, name: e.target.value }))} />
                                </div>
                                <div>
                                    <label style={labelS}>구분</label>
                                    <select style={{ ...inputS, cursor: 'pointer' }} value={form.memberType}
                                        onChange={(e) => setForm(f => ({ ...f, memberType: e.target.value }))}>
                                        <option value="korean">한국인</option>
                                        <option value="international">유학생</option>
                                    </select>
                                </div>
                            </div>
                            {/* Row 2: Birth, Dept, Grade */}
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 0.7fr', gap: 12, marginBottom: 12 }}>
                                <div><label style={labelS}>생년월일</label><input style={inputS} value={form.birthDate}
                                    onChange={(e) => setForm(f => ({ ...f, birthDate: e.target.value }))} placeholder="1990.01.01" /></div>
                                <div><label style={labelS}>학과</label><input style={inputS} value={form.department}
                                    onChange={(e) => setForm(f => ({ ...f, department: e.target.value }))} /></div>
                                <div><label style={labelS}>학년</label><input style={inputS} value={form.grade}
                                    onChange={(e) => setForm(f => ({ ...f, grade: e.target.value }))} /></div>
                            </div>
                            {/* Row 3: Phone, Email */}
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 12 }}>
                                <div><label style={labelS}>전화번호</label><input style={inputS} value={form.phone}
                                    onChange={(e) => setForm(f => ({ ...f, phone: e.target.value }))} placeholder="010-0000-0000" /></div>
                                <div><label style={labelS}>이메일</label><input style={inputS} value={form.email}
                                    onChange={(e) => setForm(f => ({ ...f, email: e.target.value }))} /></div>
                            </div>
                            {/* Row 4: Marriage, Faith, Years */}
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12, marginBottom: 12 }}>
                                <div><label style={labelS}>결혼여부</label><input style={inputS} value={form.maritalStatus}
                                    onChange={(e) => setForm(f => ({ ...f, maritalStatus: e.target.value }))} placeholder="미혼/기혼" /></div>
                                <div><label style={labelS}>신급</label><input style={inputS} value={form.faithLevel}
                                    onChange={(e) => setForm(f => ({ ...f, faithLevel: e.target.value }))} placeholder="세례자" /></div>
                                <div><label style={labelS}>신앙년수</label><input style={inputS} value={form.faithYears}
                                    onChange={(e) => setForm(f => ({ ...f, faithYears: e.target.value }))} /></div>
                            </div>
                            {/* Row 5: Address */}
                            <div style={{ marginBottom: 12 }}>
                                <label style={labelS}>주소</label>
                                <input style={inputS} value={form.address} onChange={(e) => setForm(f => ({ ...f, address: e.target.value }))} />
                            </div>
                            {/* Row 6: Emergency, Home addr */}
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 12 }}>
                                <div><label style={labelS}>비상연락(관계)</label><input style={inputS} value={form.emergencyContact}
                                    onChange={(e) => setForm(f => ({ ...f, emergencyContact: e.target.value }))} /></div>
                                <div><label style={labelS}>본가주소</label><input style={inputS} value={form.homeAddress}
                                    onChange={(e) => setForm(f => ({ ...f, homeAddress: e.target.value }))} /></div>
                            </div>
                            {/* Row 7: Prev church, Position */}
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginBottom: 12 }}>
                                <div><label style={labelS}>다니던 교회</label><input style={inputS} value={form.previousChurch}
                                    onChange={(e) => setForm(f => ({ ...f, previousChurch: e.target.value }))} /></div>
                                <div><label style={labelS}>직분</label><input style={inputS} value={form.position}
                                    onChange={(e) => setForm(f => ({ ...f, position: e.target.value }))} /></div>
                            </div>
                            {/* Row 8: Leader, Cell, Service */}
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 12, marginBottom: 12 }}>
                                <div><label style={labelS}>인도자</label><input style={inputS} value={form.leader}
                                    onChange={(e) => setForm(f => ({ ...f, leader: e.target.value }))} /></div>
                                <div><label style={labelS}>셀</label><input style={inputS} value={form.cell}
                                    onChange={(e) => setForm(f => ({ ...f, cell: e.target.value }))} /></div>
                                <div><label style={labelS}>희망봉사</label><input style={inputS} value={form.servicePreference}
                                    onChange={(e) => setForm(f => ({ ...f, servicePreference: e.target.value }))} /></div>
                            </div>
                            {/* Row 9: Resident number, postal, memo */}
                            <div style={{ display: 'grid', gridTemplateColumns: '1fr 0.7fr 1fr', gap: 12, marginBottom: 16 }}>
                                <div><label style={labelS}>주민등록번호</label><input style={inputS} value={form.residentNumber}
                                    onChange={(e) => setForm(f => ({ ...f, residentNumber: e.target.value }))} placeholder="000000-0000000" /></div>
                                <div><label style={labelS}>우편번호</label><input style={inputS} value={form.postalCode}
                                    onChange={(e) => setForm(f => ({ ...f, postalCode: e.target.value }))} /></div>
                                <div><label style={labelS}>비고</label><input style={inputS} value={form.memo}
                                    onChange={(e) => setForm(f => ({ ...f, memo: e.target.value }))} /></div>
                            </div>
                            <div className="modal-actions">
                                <button type="button" className="btn btn-outline" onClick={() => setShowModal(false)}>취소</button>
                                <button type="submit" className="btn btn-primary">
                                    {editingId ? <><Save size={16} /> 수정</> : <><Plus size={16} /> 등록</>}
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
            )}

            {/* Family Group Modal */}
            {showFamilyModal && (
                <div className="modal-overlay" onClick={(e) => { if (e.target === e.currentTarget) setShowFamilyModal(false); }}>
                    <div className="modal" style={{ maxWidth: 500 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
                            <h2 className="modal-title" style={{ margin: 0 }}>
                                <Link2 size={20} style={{ verticalAlign: 'middle', marginRight: 8 }} /> 가족 그룹 설정
                            </h2>
                            <button className="cat-action-btn" onClick={() => setShowFamilyModal(false)} style={{ opacity: 1 }}><X size={20} /></button>
                        </div>
                        <p style={{ fontSize: 13, color: 'var(--text-muted)', marginBottom: 16 }}>같은 가족인 교인을 선택하고 대표자를 지정하세요.</p>
                        <div style={{ maxHeight: 300, overflowY: 'auto', marginBottom: 16 }}>
                            {members.map(m => (
                                <label key={m.id} style={{
                                    display: 'flex', alignItems: 'center', gap: 10, padding: '8px 12px',
                                    borderRadius: 8, cursor: 'pointer', marginBottom: 4,
                                    background: selectedForFamily.includes(m.id) ? 'rgba(108,99,255,0.08)' : 'transparent',
                                    border: `1px solid ${selectedForFamily.includes(m.id) ? 'rgba(108,99,255,0.3)' : 'transparent'}`,
                                }}>
                                    <input type="checkbox" checked={selectedForFamily.includes(m.id)}
                                        onChange={() => toggleFamilySelect(m.id)} style={{ width: 16, height: 16 }} />
                                    <span style={{ fontWeight: 600, flex: 1 }}>{m.name}</span>
                                    {selectedForFamily.includes(m.id) && (
                                        <button type="button" onClick={(e) => { e.preventDefault(); setRepresentativeId(m.id); }}
                                            style={{
                                                fontSize: 11, padding: '2px 10px', borderRadius: 10, cursor: 'pointer',
                                                background: representativeId === m.id ? 'var(--accent-primary)' : 'var(--bg-secondary)',
                                                color: representativeId === m.id ? 'white' : 'var(--text-primary)',
                                                border: `1px solid ${representativeId === m.id ? 'var(--accent-primary)' : 'var(--border-color)'}`,
                                                fontWeight: 600,
                                            }}>{representativeId === m.id ? '✓ 대표자' : '대표자 지정'}</button>
                                    )}
                                </label>
                            ))}
                        </div>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)', marginBottom: 12 }}>
                            선택: {selectedForFamily.length}명{representativeId && ` | 대표자: ${members.find(m => m.id === representativeId)?.name}`}
                        </div>
                        <div className="modal-actions">
                            <button type="button" className="btn btn-outline" onClick={() => setShowFamilyModal(false)}>취소</button>
                            <button type="button" className="btn btn-primary" onClick={handleCreateFamilyGroup}
                                disabled={selectedForFamily.length < 2 || !representativeId}>
                                <Link2 size={16} /> 가족 그룹 설정
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </>
    );
}
