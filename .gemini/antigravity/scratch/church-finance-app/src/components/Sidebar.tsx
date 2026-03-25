'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LayoutDashboard, ArrowLeftRight, PieChart, Users, Receipt, Settings2, Church, Target, Cog, ClipboardList, Wallet } from 'lucide-react';

const navItems = [
    { href: '/', label: '대시보드', icon: LayoutDashboard },
    { href: '/summary', label: '재무 요약', icon: PieChart },
    { href: '/transactions', label: '수입/지출 관리', icon: ArrowLeftRight },
    { href: '/budget', label: '예산 관리', icon: Target },
    { href: '/reserve-fund', label: '예비금 관리', icon: Wallet },
    { href: '/members', label: '교인 명부', icon: Users },
    { href: '/donation-receipts', label: '기부금영수증', icon: Receipt },
    { href: '/offering-count', label: '헌금계수증', icon: ClipboardList },
    { href: '/categories', label: '카테고리 관리', icon: Settings2 },
    { href: '/settings', label: '설정', icon: Cog },
];

export function Sidebar() {
    const pathname = usePathname();

    return (
        <aside className="sidebar">
            <div className="sidebar-header">
                <Link href="/" className="sidebar-logo">
                    <div className="sidebar-logo-icon">
                        <Church size={22} color="white" />
                    </div>
                    <div>
                        <div className="sidebar-logo-text">교회 재정</div>
                        <div className="sidebar-logo-sub">Financial Management</div>
                    </div>
                </Link>
            </div>
            <nav className="sidebar-nav">
                {navItems.map((item) => {
                    const isActive = pathname === item.href;
                    const Icon = item.icon;
                    return (
                        <Link
                            key={item.href}
                            href={item.href}
                            className={`nav-item ${isActive ? 'active' : ''}`}
                        >
                            <Icon className="nav-icon" size={20} />
                            <span>{item.label}</span>
                        </Link>
                    );
                })}
            </nav>
        </aside>
    );
}
