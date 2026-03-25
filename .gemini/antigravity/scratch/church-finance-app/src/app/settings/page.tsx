'use client';

import { useState, useEffect, useCallback } from 'react';
import { Download, Upload, Trash2, Shield, AlertTriangle, HardDrive, RotateCcw, Clock, Building2, Save } from 'lucide-react';

// Type for the Electron API exposed via preload
interface ElectronAPI {
    backupSave: () => Promise<{ success: boolean; path?: string; error?: string; canceled?: boolean }>;
    backupLoad: () => Promise<{ success: boolean; error?: string; canceled?: boolean }>;
    backupList: () => Promise<{ success: boolean; backups: AutoBackup[]; error?: string }>;
    backupRestoreAuto: (fileName: string) => Promise<{ success: boolean; error?: string; canceled?: boolean }>;
    onMenuBackupSave: (callback: () => void) => void;
    onMenuBackupLoad: (callback: () => void) => void;
}

interface AutoBackup {
    name: string;
    size: number;
    date: string;
}

declare global {
    interface Window {
        electron?: ElectronAPI;
    }
}

export default function SettingsPage() {
    const [toast, setToast] = useState<{ msg: string; type: string } | null>(null);
    const [importing, setImporting] = useState(false);
    const [showResetConfirm, setShowResetConfirm] = useState(false);
    const [resetText, setResetText] = useState('');
    const [isElectron, setIsElectron] = useState(false);
    const [autoBackups, setAutoBackups] = useState<AutoBackup[]>([]);
    const [showAutoBackups, setShowAutoBackups] = useState(false);

    // Church info state
    const [churchName, setChurchName] = useState('');
    const [representative, setRepresentative] = useState('');
    const [churchAddress, setChurchAddress] = useState('');
    const [churchPhone, setChurchPhone] = useState('');
    const [savingChurchInfo, setSavingChurchInfo] = useState(false);


    const showToast = (msg: string, type: string) => {
        setToast({ msg, type });
        setTimeout(() => setToast(null), 4000);
    };

    const handleNativeBackup = useCallback(async () => {
        if (!window.electron) return;
        const result = await window.electron.backupSave();
        if (result.canceled) return;
        if (result.success) {
            showToast(`백업 완료: ${result.path}`, 'success');
        } else {
            showToast(`백업 실패: ${result.error}`, 'error');
        }
    }, []);

    const handleNativeRestore = useCallback(async () => {
        if (!window.electron) return;
        const result = await window.electron.backupLoad();
        if (result.canceled) return;
        if (!result.success) {
            showToast(`복원 실패: ${result.error}`, 'error');
        }
        // If success, the app will restart automatically
    }, []);

    useEffect(() => {
        const hasElectron = typeof window !== 'undefined' && !!window.electron;
        setIsElectron(hasElectron);

        if (hasElectron && window.electron) {
            window.electron.onMenuBackupSave(() => handleNativeBackup());
            window.electron.onMenuBackupLoad(() => handleNativeRestore());
        }

        // Fetch church info
        fetch('/api/church-info').then(r => r.json()).then(info => {
            setChurchName(info.name || '');
            setRepresentative(info.representative || '');
            setChurchAddress(info.address || '');
            setChurchPhone(info.phone || '');
        }).catch(() => { });
    }, [handleNativeBackup, handleNativeRestore]);

    const saveChurchInfo = async () => {
        setSavingChurchInfo(true);
        try {
            await fetch('/api/church-info', {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name: churchName, representative, address: churchAddress, phone: churchPhone }),
            });
            showToast('교회 정보가 저장되었습니다', 'success');
        } catch {
            showToast('저장에 실패했습니다', 'error');
        }
        setSavingChurchInfo(false);
    };

    const loadAutoBackups = async () => {
        if (!window.electron) return;
        const result = await window.electron.backupList();
        if (result.success) {
            setAutoBackups(result.backups);
        }
    };

    const handleAutoBackupRestore = async (fileName: string) => {
        if (!window.electron) return;
        const result = await window.electron.backupRestoreAuto(fileName);
        if (result.canceled) return;
        if (!result.success) {
            showToast(`복원 실패: ${result.error}`, 'error');
        }
    };

    const handleExport = async () => {
        try {
            const res = await fetch('/api/backup');
            if (!res.ok) throw new Error('Export failed');
            const blob = await res.blob();
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `church-finance-backup-${new Date().toISOString().slice(0, 10)}.json`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            URL.revokeObjectURL(url);
            showToast('백업 파일이 다운로드되었습니다', 'success');
        } catch {
            showToast('백업 다운로드에 실패했습니다', 'error');
        }
    };

    const handleImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        if (!confirm('⚠️ 기존 데이터가 모두 삭제되고 백업 파일의 데이터로 대체됩니다.\n\n정말 복원하시겠습니까?')) {
            e.target.value = '';
            return;
        }

        setImporting(true);
        try {
            const text = await file.text();
            const json = JSON.parse(text);

            const res = await fetch('/api/backup', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(json),
            });

            if (res.ok) {
                const result = await res.json();
                showToast(`데이터 복원 완료: ${result.counts.transactions}건 거래, ${result.counts.members}명 교인`, 'success');
            } else {
                const err = await res.json();
                showToast(`복원 실패: ${err.error}`, 'error');
            }
        } catch (err: any) {
            showToast(`파일 읽기 오류: ${err.message}`, 'error');
        }
        setImporting(false);
        e.target.value = '';
    };

    const handleReset = async () => {
        if (resetText !== '초기화') return;
        try {
            const res = await fetch('/api/backup', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ data: { accounts: [], categories: [], subCategories: [], members: [], transactions: [], notes: [], budgets: [] } }),
            });
            if (res.ok) {
                showToast('모든 데이터가 초기화되었습니다', 'success');
                setShowResetConfirm(false);
                setResetText('');
            }
        } catch {
            showToast('초기화에 실패했습니다', 'error');
        }
    };

    const formatBytes = (bytes: number) => {
        if (bytes < 1024) return `${bytes} B`;
        if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
        return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    };

    const formatDate = (iso: string) => {
        const d = new Date(iso);
        return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
    };

    return (
        <div className="animate-fade-in">
            <div className="page-header">
                <h1 className="page-title">설정</h1>
                <p className="page-subtitle">교회 정보, 데이터 백업, 복원 및 시스템 관리</p>
            </div>

            {/* Church Info Section */}
            <div className="card" style={{ marginBottom: 24, border: '1px solid rgba(99, 102, 241, 0.2)' }}>
                <div className="card-header">
                    <span className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <Building2 size={18} />
                        교회 정보
                    </span>
                    <button className="btn btn-primary" onClick={saveChurchInfo} disabled={savingChurchInfo} style={{ padding: '6px 14px', fontSize: 13 }}>
                        <Save size={14} />
                        {savingChurchInfo ? '저장 중...' : '저장'}
                    </button>
                </div>
                <p style={{ fontSize: 14, color: 'var(--text-secondary)', marginBottom: 20, lineHeight: 1.6 }}>
                    결산 보고서 인쇄 시 표시되는 교회 정보를 입력하세요.
                </p>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                    <div>
                        <label style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6, display: 'block' }}>교회명</label>
                        <input type="text" className="form-input" placeholder="예: 제일교회" value={churchName}
                            onChange={e => setChurchName(e.target.value)} style={{ width: '100%' }} />
                    </div>
                    <div>
                        <label style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6, display: 'block' }}>대표자 (담임목사)</label>
                        <input type="text" className="form-input" placeholder="예: 홍길동 목사" value={representative}
                            onChange={e => setRepresentative(e.target.value)} style={{ width: '100%' }} />
                    </div>
                    <div>
                        <label style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6, display: 'block' }}>주소</label>
                        <input type="text" className="form-input" placeholder="예: 서울시 강남구..." value={churchAddress}
                            onChange={e => setChurchAddress(e.target.value)} style={{ width: '100%' }} />
                    </div>
                    <div>
                        <label style={{ fontSize: 13, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6, display: 'block' }}>전화번호</label>
                        <input type="text" className="form-input" placeholder="예: 02-1234-5678" value={churchPhone}
                            onChange={e => setChurchPhone(e.target.value)} style={{ width: '100%' }} />
                    </div>
                </div>
            </div>

            {/* Native DB Backup Section (Electron only) */}
            {isElectron && (
                <div className="card" style={{ marginBottom: 24, border: '1px solid rgba(110, 200, 130, 0.3)' }}>
                    <div className="card-header">
                        <span className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                            <HardDrive size={18} />
                            DB 파일 백업 / 복원
                        </span>
                    </div>
                    <p style={{ fontSize: 14, color: 'var(--text-secondary)', marginBottom: 8, lineHeight: 1.6 }}>
                        데이터베이스 파일을 직접 백업/복원합니다. 시스템 장애 시 데이터를 완전히 복구할 수 있습니다.
                    </p>
                    <p style={{ fontSize: 13, color: 'var(--text-tertiary, var(--text-secondary))', marginBottom: 20, lineHeight: 1.5 }}>
                        💡 앱이 시작/종료될 때 자동으로 백업됩니다 (최근 10개 유지)
                    </p>

                    <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', marginBottom: 16 }}>
                        <button className="btn btn-primary" onClick={handleNativeBackup} style={{ minWidth: 200 }}>
                            <Download size={18} />
                            DB 파일 백업 (Ctrl+S)
                        </button>

                        <button className="btn btn-outline" onClick={handleNativeRestore} style={{ minWidth: 200 }}>
                            <Upload size={18} />
                            DB 파일에서 복원 (Ctrl+O)
                        </button>

                        <button
                            className="btn btn-outline"
                            onClick={() => {
                                setShowAutoBackups(!showAutoBackups);
                                if (!showAutoBackups) loadAutoBackups();
                            }}
                            style={{ minWidth: 200 }}
                        >
                            <Clock size={18} />
                            자동 백업 목록
                        </button>
                    </div>

                    {/* Auto-backup list */}
                    {showAutoBackups && (
                        <div style={{
                            marginTop: 12,
                            padding: 16,
                            background: 'rgba(255,255,255,0.03)',
                            border: '1px solid rgba(255,255,255,0.08)',
                            borderRadius: 'var(--border-radius-sm)',
                        }}>
                            <h4 style={{ fontSize: 14, fontWeight: 600, marginBottom: 12, display: 'flex', alignItems: 'center', gap: 6 }}>
                                <RotateCcw size={14} />
                                자동 백업 목록
                            </h4>
                            {autoBackups.length === 0 ? (
                                <p style={{ fontSize: 13, color: 'var(--text-secondary)' }}>자동 백업 파일이 없습니다.</p>
                            ) : (
                                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                                    {autoBackups.map((backup) => (
                                        <div key={backup.name} style={{
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'space-between',
                                            padding: '10px 14px',
                                            background: 'rgba(255,255,255,0.02)',
                                            border: '1px solid rgba(255,255,255,0.06)',
                                            borderRadius: 'var(--border-radius-xs)',
                                        }}>
                                            <div>
                                                <div style={{ fontSize: 13, fontWeight: 500 }}>{formatDate(backup.date)}</div>
                                                <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 2 }}>
                                                    {formatBytes(backup.size)}
                                                </div>
                                            </div>
                                            <button
                                                className="btn btn-outline"
                                                style={{ padding: '5px 12px', fontSize: 12 }}
                                                onClick={() => handleAutoBackupRestore(backup.name)}
                                            >
                                                <RotateCcw size={14} />
                                                복원
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}

                    <div style={{
                        marginTop: 16,
                        padding: '12px 16px',
                        background: 'rgba(110, 200, 130, 0.08)',
                        border: '1px solid rgba(110, 200, 130, 0.2)',
                        borderRadius: 'var(--border-radius-xs)',
                        fontSize: 13,
                        color: 'var(--text-secondary)',
                        lineHeight: 1.5,
                    }}>
                        <strong style={{ color: 'rgba(110, 200, 130, 0.9)' }}>✅ 안전:</strong> 복원 시 현재 데이터가 먼저 자동 백업된 후 교체됩니다.
                        앱이 자동으로 재시작됩니다.
                    </div>
                </div>
            )}

            {/* JSON Backup Section */}
            <div className="card" style={{ marginBottom: 24 }}>
                <div className="card-header">
                    <span className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <Shield size={18} />
                        데이터 백업 및 복원 (JSON)
                    </span>
                </div>
                <p style={{ fontSize: 14, color: 'var(--text-secondary)', marginBottom: 24, lineHeight: 1.6 }}>
                    데이터를 JSON 파일로 백업하거나, 이전에 백업한 파일에서 데이터를 복원할 수 있습니다.
                    <br />정기적으로 백업하여 데이터 손실에 대비하세요.
                </p>

                <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
                    <button className="btn btn-primary" onClick={handleExport} style={{ minWidth: 200 }}>
                        <Download size={18} />
                        백업 다운로드 (JSON)
                    </button>

                    <label className="btn btn-outline" style={{ minWidth: 200, cursor: 'pointer' }}>
                        <Upload size={18} />
                        {importing ? '복원 중...' : '백업 파일에서 복원'}
                        <input
                            type="file"
                            accept=".json"
                            onChange={handleImport}
                            disabled={importing}
                            style={{ display: 'none' }}
                        />
                    </label>
                </div>

                <div style={{
                    marginTop: 20,
                    padding: '12px 16px',
                    background: 'rgba(255, 179, 0, 0.08)',
                    border: '1px solid rgba(255, 179, 0, 0.2)',
                    borderRadius: 'var(--border-radius-xs)',
                    fontSize: 13,
                    color: 'var(--text-secondary)',
                    lineHeight: 1.5,
                }}>
                    <strong style={{ color: 'var(--accent-warning)' }}>⚠️ 주의:</strong> 백업 복원 시 기존 데이터가 모두 삭제되고 백업 파일의 데이터로 대체됩니다.
                    복원 전에 반드시 현재 데이터를 먼저 백업하세요.
                </div>
            </div>

            {/* Danger Zone */}
            <div className="card" style={{
                borderColor: 'rgba(255, 61, 0, 0.3)',
            }}>
                <div className="card-header">
                    <span className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--accent-danger)' }}>
                        <AlertTriangle size={18} />
                        위험 구역
                    </span>
                </div>
                <p style={{ fontSize: 14, color: 'var(--text-secondary)', marginBottom: 20 }}>
                    이 작업은 되돌릴 수 없습니다. 모든 거래, 교인, 카테고리, 예산 데이터가 영구 삭제됩니다.
                </p>

                {!showResetConfirm ? (
                    <button className="btn btn-danger" onClick={() => setShowResetConfirm(true)}>
                        <Trash2 size={18} />
                        전체 데이터 초기화
                    </button>
                ) : (
                    <div style={{
                        padding: 20,
                        background: 'rgba(255, 61, 0, 0.05)',
                        border: '1px solid rgba(255, 61, 0, 0.2)',
                        borderRadius: 'var(--border-radius-sm)',
                    }}>
                        <p style={{ fontSize: 14, fontWeight: 600, color: 'var(--accent-danger)', marginBottom: 12 }}>
                            정말 초기화하시겠습니까? &quot;초기화&quot;를 입력하세요:
                        </p>
                        <div style={{ display: 'flex', gap: 12, alignItems: 'center' }}>
                            <input
                                type="text"
                                className="form-input"
                                style={{ maxWidth: 200 }}
                                placeholder="초기화"
                                value={resetText}
                                onChange={e => setResetText(e.target.value)}
                            />
                            <button
                                className="btn btn-danger"
                                disabled={resetText !== '초기화'}
                                onClick={handleReset}
                            >
                                확인
                            </button>
                            <button className="btn btn-outline" onClick={() => { setShowResetConfirm(false); setResetText(''); }}>
                                취소
                            </button>
                        </div>
                    </div>
                )}
            </div>

            {toast && <div className={`toast ${toast.type}`}>{toast.msg}</div>}
        </div>
    );
}
