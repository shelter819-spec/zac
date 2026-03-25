'use client';

import { useEffect, useState, useCallback } from 'react';
import { TrendingUp, TrendingDown, Wallet, ChevronLeft, ChevronRight, Plus, PieChart, Target, ArrowRight } from 'lucide-react';
import { formatKRW, formatMonthYear, formatFiscalMonthLabel } from '@/lib/utils';
import Link from 'next/link';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';

interface DashboardData {
  summary: {
    totalIncome: number;
    totalExpense: number;
    balance: number;
    churchIncome: number;
    churchExpense: number;
    churchBalance: number;
    chaplaincyIncome: number;
    chaplaincyExpense: number;
    chaplaincyBalance: number;
    churchCarryover: number;
    chaplaincyCarryover: number;
    totalCarryover: number;
  };
  budget: { income: number; expense: number };
  recentTransactions: Array<{
    id: number;
    date: string;
    amount: number;
    description: string;
    account: { name: string };
    subCategory: { name: string; category: { name: string; type: string } };
  }>;
  chartData: Array<{ name: string; 수입: number; 지출: number }>;
  month: { year: number; month: number };
}

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null);
  const [currentDate, setCurrentDate] = useState(new Date());
  const [loading, setLoading] = useState(true);

  const [error, setError] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const monthStr = `${currentDate.getFullYear()}-${String(currentDate.getMonth() + 1).padStart(2, '0')}`;
      const res = await fetch(`/api/dashboard?month=${monthStr}`);
      if (!res.ok) {
        let errorMsg = 'Failed to load data';
        try {
          const errorJson = await res.json();
          errorMsg = errorJson.error || res.statusText;
        } catch {
          errorMsg = `Server error: ${res.status} ${res.statusText}`;
        }
        throw new Error(errorMsg);
      }
      const json = await res.json();



      setData(json);
    } catch (err: any) {
      console.error(err);
      setError(err.message || 'An unknown error occurred');
    } finally {
      setLoading(false);
    }
  }, [currentDate]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const changeMonth = (delta: number) => {
    setCurrentDate(prev => {
      const d = new Date(prev);
      d.setMonth(d.getMonth() + delta);
      return d;
    });
  };

  if (loading) {
    return (
      <div className="animate-fade-in">
        <div className="page-header">
          <h1 className="page-title">대시보드</h1>
          <p className="page-subtitle">로딩 중...</p>
        </div>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="animate-fade-in">
        <div className="page-header">
          <h1 className="page-title">대시보드</h1>
          <p className="status-error">오류가 발생했습니다: {error}</p>
          <button className="btn btn-primary" onClick={fetchData} style={{ marginTop: 20 }}>다시 시도</button>
        </div>
      </div>
    );
  }

  const { summary, budget, recentTransactions, chartData } = data;
  const expensePct = budget.expense > 0 ? Math.min((summary.totalExpense / budget.expense) * 100, 150) : 0;
  const incomePct = budget.income > 0 ? Math.min((summary.totalIncome / budget.income) * 100, 150) : 0;

  return (
    <div className="animate-fade-in">
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <h1 className="page-title">대시보드</h1>
          <p className="page-subtitle">교회 재정 현황을 한눈에 확인하세요</p>
        </div>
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
      </div>

      {/* Summary Cards */}
      <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(4, 1fr)' }}>
        <div className="card">
          <div className="card-header">
            <span className="card-title">전월 이월</span>
            <div className="card-icon" style={{ background: 'rgba(108, 99, 255, 0.1)', color: 'var(--accent-primary)' }}>
              <Wallet size={22} />
            </div>
          </div>
          <div className="card-value" style={{ color: 'var(--accent-primary)' }}>{formatKRW(summary.totalCarryover)}</div>
          <div style={{ marginTop: 12, display: 'flex', gap: 16, fontSize: 13, color: 'var(--text-secondary)' }}>
            <span>교회: {formatKRW(summary.churchCarryover)}</span>
            <span>교목실: {formatKRW(summary.chaplaincyCarryover)}</span>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <span className="card-title">당월 수입</span>
            <div className="card-icon income">
              <TrendingUp size={22} />
            </div>
          </div>
          <div className="card-value income">{formatKRW(summary.totalIncome)}</div>
          <div style={{ marginTop: 12, display: 'flex', gap: 16, fontSize: 13, color: 'var(--text-secondary)' }}>
            <span>교회: {formatKRW(summary.churchIncome)}</span>
            <span>교목실: {formatKRW(summary.chaplaincyIncome)}</span>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <span className="card-title">당월 지출</span>
            <div className="card-icon expense">
              <TrendingDown size={22} />
            </div>
          </div>
          <div className="card-value expense">{formatKRW(summary.totalExpense)}</div>
          <div style={{ marginTop: 12, display: 'flex', gap: 16, fontSize: 13, color: 'var(--text-secondary)' }}>
            <span>교회: {formatKRW(summary.churchExpense)}</span>
            <span>교목실: {formatKRW(summary.chaplaincyExpense)}</span>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <span className="card-title">현재 잔고</span>
            <div className="card-icon balance">
              <Wallet size={22} />
            </div>
          </div>
          <div className="card-value" style={{ color: (summary.totalCarryover + summary.balance) >= 0 ? 'var(--accent-success)' : 'var(--accent-danger)' }}>
            {formatKRW(summary.totalCarryover + summary.balance)}
          </div>
          <div style={{ marginTop: 12, display: 'flex', gap: 16, fontSize: 13, color: 'var(--text-secondary)' }}>
            <span>교회: {formatKRW(summary.churchCarryover + summary.churchBalance)}</span>
            <span>교목실: {formatKRW(summary.chaplaincyCarryover + summary.chaplaincyBalance)}</span>
          </div>
        </div>
      </div>

      {/* Budget Progress Cards (only show if budget set) */}
      {(budget.income > 0 || budget.expense > 0) && (
        <div className="grid-2" style={{ marginBottom: 32 }}>
          {budget.expense > 0 && (
            <div className="card">
              <div className="card-header">
                <span className="card-title">지출 예산 달성률 ({currentDate.getFullYear()}년)</span>
                <Target size={18} style={{ color: 'var(--text-muted)' }} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 8 }}>
                <span style={{ fontSize: 24, fontWeight: 700, color: expensePct >= 100 ? 'var(--accent-danger)' : 'var(--text-primary)' }}>
                  {expensePct.toFixed(1)}%
                </span>
                <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                  {formatKRW(summary.totalExpense)} / {formatKRW(budget.expense)}
                </span>
              </div>
              <div className="progress-bar">
                <div className="progress-fill" style={{
                  width: `${Math.min(expensePct, 100)}%`,
                  background: expensePct >= 90 ? 'var(--gradient-expense)' : 'var(--gradient-primary)',
                }} />
              </div>
            </div>
          )}
          {budget.income > 0 && (
            <div className="card">
              <div className="card-header">
                <span className="card-title">수입 예산 달성률 ({currentDate.getFullYear()}년)</span>
                <Target size={18} style={{ color: 'var(--text-muted)' }} />
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: 8 }}>
                <span style={{ fontSize: 24, fontWeight: 700, color: incomePct >= 100 ? 'var(--accent-success)' : 'var(--text-primary)' }}>
                  {incomePct.toFixed(1)}%
                </span>
                <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                  {formatKRW(summary.totalIncome)} / {formatKRW(budget.income)}
                </span>
              </div>
              <div className="progress-bar">
                <div className="progress-fill" style={{
                  width: `${Math.min(incomePct, 100)}%`,
                  background: 'var(--gradient-income)',
                }} />
              </div>
            </div>
          )}
        </div>
      )}

      <div className="grid-2">
        {/* Chart */}
        <div className="card">
          <div className="card-header">
            <span className="card-title">카테고리별 수입/지출</span>
          </div>
          <div className="chart-container">
            {chartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(42,42,69,0.5)" />
                  <XAxis dataKey="name" tick={{ fill: '#a0a0b8', fontSize: 12 }} padding={{ left: 20, right: 20 }} />
                  <YAxis width={50} tick={{ fill: '#a0a0b8', fontSize: 12 }} tickFormatter={(v) => `${(v / 10000).toFixed(0)}만`} />
                  <Tooltip
                    contentStyle={{
                      background: '#1a1a2e',
                      border: '1px solid #2a2a45',
                      borderRadius: 10,
                      color: '#f0f0f5',
                    }}
                    formatter={(value: number | undefined) => formatKRW(value ?? 0)}
                  />
                  <Bar dataKey="수입" fill="#00e676" radius={[4, 4, 0, 0]} />
                  <Bar dataKey="지출" fill="#ff5252" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="empty-state">
                <div className="empty-state-text">이번 달 데이터가 없습니다</div>
              </div>
            )}
          </div>
        </div>

        {/* Recent Transactions */}
        <div className="card">
          <div className="card-header">
            <span className="card-title">최근 거래</span>
            <Link href="/transactions" style={{ fontSize: 13, color: 'var(--accent-primary)', textDecoration: 'none', display: 'flex', alignItems: 'center', gap: 4 }}>
              전체 보기 <ArrowRight size={14} />
            </Link>
          </div>
          {recentTransactions.length > 0 ? (
            <div className="table-container">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>날짜</th>
                    <th>내용</th>
                    <th>계좌</th>
                    <th style={{ textAlign: 'right' }}>금액</th>
                  </tr>
                </thead>
                <tbody>
                  {recentTransactions.map((tx) => (
                    <tr key={tx.id}>
                      <td>{new Date(tx.date).toLocaleDateString('ko-KR')}</td>
                      <td>
                        <div>{tx.description}</div>
                        <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                          {tx.subCategory.category.name} &gt; {tx.subCategory.name}
                        </div>
                      </td>
                      <td><span className="badge badge-account">{tx.account.name}</span></td>
                      <td style={{ textAlign: 'right' }}>
                        <span className={tx.subCategory.category.type === 'income' ? 'amount-income' : 'amount-expense'}>
                          {tx.subCategory.category.type === 'income' ? '+' : '-'}{formatKRW(tx.amount)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="empty-state">
              <div className="empty-state-text">최근 거래가 없습니다</div>
            </div>
          )}
        </div>
      </div>

      {/* Quick Actions */}
      <div style={{ marginTop: 32 }}>
        <h3 style={{ fontSize: 16, fontWeight: 700, marginBottom: 16, color: 'var(--text-secondary)' }}>빠른 바로가기</h3>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 16 }}>
          <Link href="/transactions" className="quick-action">
            <div className="quick-action-icon" style={{ background: 'rgba(108, 99, 255, 0.1)', color: 'var(--accent-primary)' }}>
              <Plus size={20} />
            </div>
            거래 입력
          </Link>
          <Link href="/summary" className="quick-action">
            <div className="quick-action-icon" style={{ background: 'rgba(0, 230, 118, 0.1)', color: 'var(--accent-success)' }}>
              <PieChart size={20} />
            </div>
            재무 요약
          </Link>
          <Link href="/budget" className="quick-action">
            <div className="quick-action-icon" style={{ background: 'rgba(255, 179, 0, 0.1)', color: 'var(--accent-warning)' }}>
              <Target size={20} />
            </div>
            예산 관리
          </Link>
          <Link href="/donation-receipts" className="quick-action">
            <div className="quick-action-icon" style={{ background: 'rgba(0, 210, 255, 0.1)', color: 'var(--accent-secondary)' }}>
              <TrendingUp size={20} />
            </div>
            기부금영수증
          </Link>
        </div>
      </div>
    </div>
  );
}
