'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import {
  LayoutDashboard,
  UtensilsCrossed,
  Tags,
  Users,
  Grid,
  ClipboardList,
  Receipt,
  CreditCard,
  BarChart3,
  Settings,
  ShieldCheck,
  LogOut,
  ChevronRight,
  Flame,
} from 'lucide-react';

interface SidebarProps {
  isOpen: boolean;
  onClose?: () => void;
}

export default function Sidebar({ isOpen, onClose }: SidebarProps) {
  const pathname = usePathname();
  const { user, logout } = useAuth();

  const navItems = [
    { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
    { label: 'Menu Items', href: '/menu', icon: UtensilsCrossed },
    { label: 'Categories', href: '/categories', icon: Tags },
    { label: 'Dining Tables', href: '/tables', icon: Grid },
    { label: 'Orders', href: '/orders', icon: ClipboardList },
    { label: 'Billing', href: '/billing', icon: Receipt },
    { label: 'Payments', href: '/payments', icon: CreditCard },
    { label: 'Customers', href: '/customers', icon: Users },
    { label: 'Reports', href: '/reports', icon: BarChart3 },
    ...(user?.role === 'ADMIN'
      ? [
          { label: 'Staff Accounts', href: '/staff', icon: ShieldCheck },
          { label: 'Settings', href: '/settings', icon: Settings },
        ]
      : []),
  ];

  return (
    <>
      {/* Mobile overlay */}
      {isOpen && (
        <div
          onClick={onClose}
          className="fixed inset-0 z-40 bg-black/50 backdrop-blur-sm lg:hidden transition-opacity"
        />
      )}

      <aside
        id="primary-navigation"
        aria-label="Primary navigation"
        aria-hidden={!isOpen && typeof window !== "undefined" && window.matchMedia("(max-width: 1023px)").matches}
        className={`fixed top-0 bottom-0 left-0 z-50 w-[min(16rem,calc(100vw-2rem))] bg-charcoal-900 text-slate-100 flex flex-col border-r border-charcoal-800 transition-transform duration-300 ease-in-out lg:translate-x-0 ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Brand Header */}
        <div className="h-16 flex items-center justify-between px-6 border-b border-charcoal-800/80 bg-charcoal-950/40">
          <Link href="/dashboard" className="flex items-center gap-3 group">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-orange-600 to-amber-500 flex items-center justify-center shadow-lg shadow-orange-500/20 group-hover:scale-105 transition-transform">
              <Flame className="w-5 h-5 text-white" />
            </div>
            <div>
              <span className="font-bold text-base tracking-tight text-white block leading-tight">
                Grand Bistro
              </span>
              <span className="text-[10px] uppercase tracking-wider text-orange-400 font-semibold">
                Management System
              </span>
            </div>
          </Link>
        </div>

        {/* Navigation links */}
        <div className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          <div className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Main Menu
          </div>
          {navItems.map((item) => {
            const isActive = pathname === item.href || (item.href !== '/dashboard' && pathname.startsWith(item.href));
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onClose}
                className={`group flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all ${
                  isActive
                    ? 'bg-orange-500 text-white shadow-md shadow-orange-500/20 font-semibold'
                    : 'text-slate-300 hover:text-white hover:bg-charcoal-800/60'
                }`}
              >
                <div className="flex items-center gap-3">
                  <Icon
                    className={`w-4 h-4 transition-colors ${
                      isActive ? 'text-white' : 'text-slate-400 group-hover:text-white'
                    }`}
                  />
                  <span>{item.label}</span>
                </div>
                {isActive && <ChevronRight className="w-3.5 h-3.5 text-white/70" />}
              </Link>
            );
          })}
        </div>

        {/* User Card & Logout */}
        <div className="p-3 border-t border-charcoal-800/80 bg-charcoal-950/40">
          <div className="p-3 rounded-xl bg-charcoal-800/60 border border-charcoal-700/50 mb-2">
            <div className="flex items-center justify-between">
              <div className="truncate">
                <p className="text-sm font-semibold text-white truncate">{user?.name || 'User'}</p>
                <p className="text-xs text-slate-400 truncate">{user?.email || 'user@bistro.com'}</p>
              </div>
              <span
                className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                  user?.role === 'ADMIN'
                    ? 'bg-orange-500/20 text-orange-400 border border-orange-500/30'
                    : 'bg-blue-500/20 text-blue-400 border border-blue-500/30'
                }`}
              >
                {user?.role || 'STAFF'}
              </span>
            </div>
          </div>

          <button
            onClick={logout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold text-rose-300 hover:text-white hover:bg-rose-600/20 transition-all border border-transparent hover:border-rose-500/30"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>
    </>
  );
}
