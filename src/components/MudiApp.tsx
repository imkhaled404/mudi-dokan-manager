'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  Bell,
  BookOpen,
  Calendar,
  ChevronDown,
  Home,
  KeyRound,
  Layers,
  LogOut,
  Menu,
  MessageCircle,
  Moon,
  MoreHorizontal,
  Package,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Sun,
  Truck,
  User,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import type { BootstrapData, Customer } from '@/lib/types';
import {
  daysOverdue,
  formatBnDateShort,
  formatBnHeaderDate,
  formatTaka,
  getInitialsBn,
  toBnDigits,
} from '@/lib/format';
import OverviewView from './OverviewView';
import PosView from './PosView';
import SalesListView from './SalesListView';
import InventoryView from './InventoryView';
import CustomersDueView from './CustomersDueView';
import SuppliersView from './SuppliersView';
import LedgerView from './LedgerView';
import ExpensesView from './ExpensesView';
import ReportsView from './ReportsView';
import DueReminderModal from './DueReminderModal';
import ExpenseModal from './ExpenseModal';
import ProfileModal from './ProfileModal';

interface MudiAppProps {
  onLoggedOut: () => void;
  onExitImpersonation?: () => void;
}

type NavKey =
  | 'overview'
  | 'pos'
  | 'sales-list'
  | 'inventory'
  | 'suppliers'
  | 'dues'
  | 'ledger'
  | 'expenses'
  | 'reports';

const NAV_ITEMS: Array<{ key: NavKey; label: string; icon: React.ComponentType<{ size?: number }> }> = [
  { key: 'overview', label: 'ওভারভিউ', icon: Home },
  { key: 'pos', label: 'বিক্রি', icon: ShoppingCart },
  { key: 'sales-list', label: 'বিক্রির তালিকা', icon: Calendar },
  { key: 'inventory', label: 'ইনভেন্টরি', icon: Package },
  { key: 'suppliers', label: 'সরবরাহকারী', icon: Truck },
  { key: 'dues', label: 'বাকির খাতা', icon: Users },
  { key: 'ledger', label: 'হিসাবের খাতা', icon: BookOpen },
  { key: 'expenses', label: 'খরচ', icon: Wallet },
  { key: 'reports', label: 'রিপোর্ট', icon: BarChart3 },
];

export default function MudiApp({ onLoggedOut, onExitImpersonation }: MudiAppProps) {
  const [data, setData] = useState<BootstrapData | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<NavKey>('overview');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark'>('light');

  const [notifOpen, setNotifOpen] = useState(false);
  const [profileMenuOpen, setProfileMenuOpen] = useState(false);
  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [profileModal, setProfileModal] = useState<'profile' | 'password' | 'plan' | null>(null);
  const [reminderCustomer, setReminderCustomer] = useState<Customer | null>(null);
  const [ledgerTarget, setLedgerTarget] = useState<{
    mode: 'supplier' | 'customer';
    id: number | null;
  }>({ mode: 'supplier', id: null });

  const [toasts, setToasts] = useState<Array<{ id: number; msg: string; isError?: boolean }>>([]);

  const addToast = useCallback((msg: string, isError = false) => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, msg, isError }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const loadData = useCallback(async () => {
    const res = await fetch('/api/bootstrap', { cache: 'no-store' });
    if (res.status === 401 || res.status === 403) {
      onLoggedOut();
      return;
    }
    if (res.ok) {
      const json: BootstrapData = await res.json();
      setData(json);
    }
    setLoading(false);
  }, [onLoggedOut]);

  useEffect(() => {
    loadData();
    const savedTheme = localStorage.getItem('mudi_theme');
    if (savedTheme === 'dark' || savedTheme === 'light') {
      setTheme(savedTheme);
      document.documentElement.setAttribute('data-theme', savedTheme);
    }
  }, [loadData]);

  function toggleTheme() {
    const next = theme === 'light' ? 'dark' : 'light';
    setTheme(next);
    document.documentElement.setAttribute('data-theme', next);
    localStorage.setItem('mudi_theme', next);
  }

  async function handleLogout() {
    await fetch('/api/auth/logout', { method: 'POST' });
    onLoggedOut();
  }

  async function handleReturnToAdmin() {
    await fetch('/api/admin/impersonate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ shopId: null }),
    });
    if (onExitImpersonation) onExitImpersonation();
  }

  function navigateTo(tab: string) {
    setActiveTab(tab as NavKey);
    setMobileMenuOpen(false);
    setNotifOpen(false);
  }

  const alerts = useMemo(() => {
    if (!data) {
      return { lowStock: [], overdueCustomers: [], overdueSuppliers: [], scheduledReminders: [], count: 0 };
    }
    const lowStock = data.products.filter((p) => p.stock <= p.alertThreshold);
    const overdueCustomers = data.customers.filter(
      (c) => c.currentDue > 0 && daysOverdue(c.dueDate) > 0
    );
    const overdueSuppliers = data.suppliers.filter(
      (s) => s.currentBalance > 0 && daysOverdue(s.dueDate) > 0
    );
    const scheduledReminders = data.dueReminders.filter((r) => r.status === 'scheduled');
    const count =
      (lowStock.length > 0 ? 1 : 0) +
      (overdueCustomers.length > 0 ? 1 : 0) +
      (overdueSuppliers.length > 0 ? 1 : 0) +
      (scheduledReminders.length > 0 ? 1 : 0);
    return { lowStock, overdueCustomers, overdueSuppliers, scheduledReminders, count };
  }, [data]);

  const currentNav = NAV_ITEMS.find((i) => i.key === activeTab) || NAV_ITEMS[0];

  if (loading || !data) {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexDirection: 'column',
          gap: 12,
        }}
      >
        <div className="brand-logo" style={{ width: 52, height: 52 }}>
          <ShoppingBag size={24} />
        </div>
        <span style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>
          মুদি ম্যানেজার লোড হচ্ছে...
        </span>
      </div>
    );
  }

  return (
    <div className="app-shell">
      {mobileMenuOpen && (
        <div className="sidebar-scrim" onClick={() => setMobileMenuOpen(false)} />
      )}

      {/* Dark Navy Sidebar */}
      <aside
        className={`sidebar ${sidebarCollapsed ? 'collapsed' : ''} ${
          mobileMenuOpen ? 'mobile-open' : ''
        }`}
      >
        <div className="sidebar-brand">
          <div className="brand-logo">
            <ShoppingBag size={20} />
          </div>
          {!sidebarCollapsed && (
            <div className="brand-text">
              <strong>মুদি</strong>
              <span>{data.profile.shopName}</span>
            </div>
          )}
        </div>

        <nav className="sidebar-nav" aria-label="প্রধান মেনু">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.key;
            return (
              <button
                key={item.key}
                id={`nav-${item.key}`}
                type="button"
                className={`nav-item ${isActive ? 'active' : ''}`}
                title={sidebarCollapsed ? item.label : undefined}
                onClick={() => navigateTo(item.key)}
              >
                <Icon size={18} />
                {!sidebarCollapsed && <span>{item.label}</span>}
                {!sidebarCollapsed && item.key === 'inventory' && alerts.lowStock.length > 0 && (
                  <span className="nav-badge">{toBnDigits(alerts.lowStock.length)}</span>
                )}
                {!sidebarCollapsed && item.key === 'dues' && alerts.overdueCustomers.length > 0 && (
                  <span className="nav-dot" />
                )}
              </button>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          {!sidebarCollapsed && (
            <button
              type="button"
              onClick={() => setProfileModal('plan')}
              style={{
                width: '100%',
                textAlign: 'left',
                padding: '10px 12px',
                borderRadius: 11,
                background: 'rgba(255,255,255,0.06)',
                border: '1px solid rgba(255,255,255,0.08)',
                marginBottom: 8,
                color: '#e2e8f0',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12.5 }}>
                <strong style={{ color: '#fff' }}>{data.profile.effectivePlanName} প্যাকেজ</strong>
                <span style={{ color: '#fb923c', fontWeight: 700 }}>
                  {data.profile.effectiveMonthlyFee === 0
                    ? 'ফ্রি'
                    : `${formatTaka(data.profile.effectiveMonthlyFee)}/মাস`}
                </span>
              </div>
              <div style={{ fontSize: 11.5, color: '#94a3b8', marginTop: 3 }}>
                ক্রেতা: {toBnDigits(data.profile.customerCount)}
                {data.profile.maxCustomers
                  ? ` / ${toBnDigits(data.profile.maxCustomers)}`
                  : ' (আনলিমিটেড)'}
              </div>
            </button>
          )}
          <button
            type="button"
            className="nav-item hide-mobile"
            onClick={() => setSidebarCollapsed((c) => !c)}
          >
            {sidebarCollapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
            {!sidebarCollapsed && <span>মেনু ছোট করুন</span>}
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className={`main-area ${sidebarCollapsed ? 'collapsed' : ''}`}>
        {/* Super Admin Impersonation Bar */}
        {data.profile.isImpersonating && (
          <div
            className="no-print"
            style={{
              background: '#1e293b',
              color: '#f8fafc',
              padding: '9px 20px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              flexWrap: 'wrap',
              fontSize: 13.5,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <ShieldCheck size={16} style={{ color: '#fb923c' }} />
              <span>
                সুপার অ্যাডমিন ভিউ: <strong>{data.profile.shopName}</strong> ({data.profile.username})
              </span>
            </div>
            <button
              id="return-to-superadmin-btn"
              type="button"
              className="btn btn-primary btn-xs"
              onClick={handleReturnToAdmin}
            >
              <ArrowLeft size={14} />
              সুপার অ্যাডমিন প্যানেলে ফিরে যান
            </button>
          </div>
        )}

        {/* Due Subscription Bill Reminder Bar for Shop Owners */}
        {data.profile.billingStatus === 'due' && data.profile.effectiveMonthlyFee > 0 && (
          <div
            className="no-print"
            style={{
              background: 'var(--amber-soft)',
              borderBottom: '1px solid var(--border)',
              color: 'var(--text)',
              padding: '9px 16px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 10,
              flexWrap: 'wrap',
              fontSize: 13,
            }}
          >
            <span>
              আপনার <strong>{data.profile.effectivePlanName}</strong> প্যাকেজের মাসিক বিল{' '}
              <strong>{formatTaka(data.profile.effectiveMonthlyFee)}</strong> বকেয়া আছে।
            </span>
            <button
              type="button"
              className="btn btn-primary btn-xs"
              onClick={() => setProfileModal('plan')}
            >
              বিল পরিশোধ করুন
            </button>
          </div>
        )}

        <header className="top-header">
          <div className="header-left">
            <button
              type="button"
              className="menu-toggle-btn"
              onClick={() => {
                if (window.innerWidth <= 860) setMobileMenuOpen((v) => !v);
                else setSidebarCollapsed((v) => !v);
              }}
              aria-label="মেনু"
            >
              <Menu size={18} />
            </button>
            <div className="header-title">
              <h2>{currentNav.label}</h2>
              <span>{formatBnHeaderDate()}</span>
            </div>
          </div>

          <div className="header-actions">
            <button
              id="header-add-expense-btn"
              type="button"
              className="btn btn-outline btn-sm hide-mobile"
              onClick={() => setExpenseModalOpen(true)}
            >
              <Plus size={15} />
              খরচ
            </button>

            <button
              id="header-new-sale-btn"
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => navigateTo('pos')}
            >
              <ShoppingCart size={15} />
              <span>বিক্রি</span>
            </button>

            {/* Notifications */}
            <div style={{ position: 'relative' }}>
              <button
                id="notifications-btn"
                type="button"
                className="icon-btn"
                onClick={() => {
                  setNotifOpen((v) => !v);
                  setProfileMenuOpen(false);
                }}
                aria-label="নোটিফিকেশন"
              >
                <Bell size={19} />
                {alerts.count > 0 && (
                  <span className="icon-btn-badge">{toBnDigits(alerts.count)}</span>
                )}
              </button>

              {notifOpen && (
                <>
                  <div
                    onClick={() => setNotifOpen(false)}
                    style={{
                      position: 'fixed',
                      inset: 0,
                      zIndex: 55,
                      background: 'transparent',
                    }}
                  />
                  <div className="popover">
                    <div
                      style={{
                        padding: '12px 16px',
                        borderBottom: '1px solid var(--border)',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                      }}
                    >
                      <strong>নোটিফিকেশন ও অ্যালার্ট</strong>
                      <button onClick={() => setNotifOpen(false)} aria-label="বন্ধ করুন">
                        <X size={16} />
                      </button>
                    </div>
                    <div style={{ maxHeight: 360, overflowY: 'auto' }}>
                      {alerts.lowStock.length > 0 && (
                        <div
                          style={{
                            padding: '12px 16px',
                            borderBottom: '1px solid var(--border)',
                            cursor: 'pointer',
                          }}
                          onClick={() => navigateTo('inventory')}
                        >
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 600, color: 'var(--red)' }}>
                            <AlertTriangle size={15} />
                            {toBnDigits(alerts.lowStock.length)}টি পণ্যের স্টক কম
                          </div>
                          <div style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 2 }}>
                            {alerts.lowStock.map((p) => p.name).join(', ')}
                          </div>
                        </div>
                      )}

                      {alerts.overdueCustomers.length > 0 && (
                        <div style={{ padding: '12px 16px', borderBottom: '1px solid var(--border)' }}>
                          <div style={{ fontWeight: 600, color: 'var(--amber)' }}>
                            {toBnDigits(alerts.overdueCustomers.length)} জন ক্রেতার বাকির তারিখ পেরিয়েছে
                          </div>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginTop: 8 }}>
                            {alerts.overdueCustomers.slice(0, 3).map((c) => (
                              <div
                                key={c.id}
                                style={{
                                  display: 'flex',
                                  justifyContent: 'space-between',
                                  alignItems: 'center',
                                  gap: 8,
                                  fontSize: 12.5,
                                }}
                              >
                                <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                  {c.name} ({formatTaka(c.currentDue)})
                                </span>
                                <button
                                  className="btn btn-whatsapp btn-xs"
                                  style={{ flexShrink: 0 }}
                                  onClick={() => {
                                    setNotifOpen(false);
                                    setReminderCustomer(c);
                                  }}
                                >
                                  <MessageCircle size={12} />
                                  মেসেজ
                                </button>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                      {alerts.overdueSuppliers.length > 0 && (
                        <div
                          style={{
                            padding: '12px 16px',
                            borderBottom: '1px solid var(--border)',
                            cursor: 'pointer',
                          }}
                          onClick={() => navigateTo('suppliers')}
                        >
                          <div style={{ fontWeight: 600, color: 'var(--red)' }}>
                            {toBnDigits(alerts.overdueSuppliers.length)} জন সরবরাহকারীর পরিশোধের তারিখ পেরিয়েছে
                          </div>
                        </div>
                      )}

                      {alerts.scheduledReminders.length > 0 && (
                        <div style={{ padding: '12px 16px' }}>
                          <div style={{ fontWeight: 600, color: 'var(--green)', marginBottom: 4 }}>
                            শিডিউল করা বকেয়া রিমাইন্ডার ({toBnDigits(alerts.scheduledReminders.length)})
                          </div>
                          {alerts.scheduledReminders.slice(0, 3).map((r) => (
                            <div key={r.id} style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 3 }}>
                              • {r.customerName} — তারিখ: {formatBnDateShort(r.remindFromDate)}
                            </div>
                          ))}
                        </div>
                      )}

                      {alerts.count === 0 && (
                        <div style={{ padding: 24, textAlign: 'center', color: 'var(--text-muted)', fontSize: 13.5 }}>
                          সবকিছু ঠিকঠাক আছে! কোনো জরুরি অ্যালার্ট নেই।
                        </div>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Dark / Light Mode Toggle */}
            <button
              id="theme-toggle-btn"
              type="button"
              className="icon-btn"
              onClick={toggleTheme}
              aria-label="থিম পরিবর্তন"
              title={theme === 'light' ? 'ডার্ক মোড' : 'লাইট মোড'}
            >
              {theme === 'light' ? <Moon size={19} /> : <Sun size={19} />}
            </button>

            {/* Profile Dropdown */}
            <div style={{ position: 'relative' }}>
              <button
                id="profile-menu-btn"
                type="button"
                className="profile-trigger"
                onClick={() => {
                  setProfileMenuOpen((v) => !v);
                  setNotifOpen(false);
                }}
              >
                <span className="avatar-circle">
                  {data.profile.avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={data.profile.avatarUrl} alt={data.profile.ownerName} />
                  ) : (
                    getInitialsBn(data.profile.ownerName)
                  )}
                </span>
                <span className="profile-meta hide-mobile">
                  <strong>{data.profile.ownerName}</strong>
                  <span>{data.profile.ownerRole}</span>
                </span>
                <ChevronDown size={15} className="hide-mobile" style={{ color: 'var(--text-muted)' }} />
              </button>

              {profileMenuOpen && (
                <>
                  <div
                    onClick={() => setProfileMenuOpen(false)}
                    style={{ position: 'fixed', inset: 0, zIndex: 55, background: 'transparent' }}
                  />
                  <div className="popover popover-sm">
                    <div style={{ padding: '12px 14px', borderBottom: '1px solid var(--border)' }}>
                      <strong style={{ display: 'block', fontSize: 14 }}>{data.profile.ownerName}</strong>
                      <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                        {data.profile.shopName}
                      </span>
                    </div>
                    <div style={{ padding: 6, display: 'flex', flexDirection: 'column', gap: 2 }}>
                      <button
                        className="btn btn-outline btn-sm"
                        style={{ justifyContent: 'flex-start', border: 'none' }}
                        onClick={() => {
                          setProfileMenuOpen(false);
                          setProfileModal('profile');
                        }}
                      >
                        <User size={15} />
                        প্রোফাইল ও দোকান
                      </button>
                      <button
                        className="btn btn-outline btn-sm"
                        style={{ justifyContent: 'flex-start', border: 'none' }}
                        onClick={() => {
                          setProfileMenuOpen(false);
                          setProfileModal('plan');
                        }}
                      >
                        <Layers size={15} />
                        প্যাকেজ ও বিল
                      </button>
                      <button
                        className="btn btn-outline btn-sm"
                        style={{ justifyContent: 'flex-start', border: 'none' }}
                        onClick={() => {
                          setProfileMenuOpen(false);
                          setProfileModal('password');
                        }}
                      >
                        <KeyRound size={15} />
                        পাসওয়ার্ড পরিবর্তন
                      </button>
                      <button
                        className="btn btn-outline btn-sm"
                        style={{ justifyContent: 'flex-start', border: 'none', color: 'var(--red)' }}
                        onClick={handleLogout}
                      >
                        <LogOut size={15} />
                        লগআউট
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          </div>
        </header>

        <main className="page-content">
          {activeTab === 'overview' && (
            <OverviewView
              data={data}
              onNavigate={navigateTo}
              onOpenReminder={(cust) => setReminderCustomer(cust)}
            />
          )}
          {activeTab === 'pos' && (
            <PosView
              data={data}
              onRefresh={loadData}
              onToast={addToast}
              onOpenReminder={(cust) => setReminderCustomer(cust)}
            />
          )}
          {activeTab === 'sales-list' && (
            <SalesListView
              data={data}
              onOpenReminder={(cust) => setReminderCustomer(cust)}
            />
          )}
          {activeTab === 'inventory' && (
            <InventoryView data={data} onRefresh={loadData} onToast={addToast} />
          )}
          {activeTab === 'dues' && (
            <CustomersDueView
              data={data}
              onRefresh={loadData}
              onToast={addToast}
              onOpenReminder={(cust) => setReminderCustomer(cust)}
              onOpenLedger={(custId) => {
                setLedgerTarget({ mode: 'customer', id: custId });
                setActiveTab('ledger');
              }}
            />
          )}
          {activeTab === 'suppliers' && (
            <SuppliersView
              data={data}
              onRefresh={loadData}
              onToast={addToast}
              onOpenLedger={(supId) => {
                setLedgerTarget({ mode: 'supplier', id: supId });
                setActiveTab('ledger');
              }}
            />
          )}
          {activeTab === 'ledger' && (
            <LedgerView
              key={`${ledgerTarget.mode}-${ledgerTarget.id ?? 'all'}`}
              data={data}
              initialMode={ledgerTarget.mode}
              initialEntityId={ledgerTarget.id}
              onBackOverview={() => navigateTo('overview')}
              onOpenReminder={(cust) => setReminderCustomer(cust)}
            />
          )}
          {activeTab === 'expenses' && (
            <ExpensesView
              data={data}
              onRefresh={loadData}
              onToast={addToast}
              onOpenAddExpense={() => setExpenseModalOpen(true)}
            />
          )}
          {activeTab === 'reports' && <ReportsView data={data} />}
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="mobile-bottom-nav" aria-label="মোবাইল মেনু">
        <button
          className={`mobile-nav-btn ${activeTab === 'overview' ? 'active' : ''}`}
          onClick={() => navigateTo('overview')}
        >
          <Home size={19} />
          <span>ওভারভিউ</span>
        </button>
        <button
          className={`mobile-nav-btn ${activeTab === 'pos' ? 'active' : ''}`}
          onClick={() => navigateTo('pos')}
        >
          <ShoppingCart size={19} />
          <span>বিক্রি</span>
        </button>
        <button
          className={`mobile-nav-btn ${activeTab === 'dues' ? 'active' : ''}`}
          onClick={() => navigateTo('dues')}
        >
          <Users size={19} />
          <span>বাকি</span>
        </button>
        <button
          className={`mobile-nav-btn ${activeTab === 'inventory' ? 'active' : ''}`}
          onClick={() => navigateTo('inventory')}
        >
          <Package size={19} />
          <span>স্টক</span>
        </button>
        <button
          className={`mobile-nav-btn ${mobileMenuOpen ? 'active' : ''}`}
          onClick={() => setMobileMenuOpen((v) => !v)}
        >
          <MoreHorizontal size={19} />
          <span>আরও</span>
        </button>
      </nav>

      {/* Modals */}
      {reminderCustomer && (
        <DueReminderModal
          customer={reminderCustomer}
          profile={data.profile}
          reminders={data.dueReminders}
          onClose={() => setReminderCustomer(null)}
          onSaved={async (msg) => {
            await loadData();
            addToast(msg);
          }}
        />
      )}

      {expenseModalOpen && (
        <ExpenseModal
          onClose={() => setExpenseModalOpen(false)}
          onCreated={async () => {
            setExpenseModalOpen(false);
            await loadData();
            addToast('নতুন খরচ সংরক্ষিত হয়েছে।');
          }}
        />
      )}

      {profileModal && (
        <ProfileModal
          profile={data.profile}
          payments={data.subscriptionPayments}
          platformSettings={data.platformSettings}
          paymentRequests={data.paymentRequests}
          initialTab={profileModal}
          onClose={() => setProfileModal(null)}
          onUpdated={async (msg) => {
            setProfileModal(null);
            await loadData();
            addToast(msg);
          }}
        />
      )}

      {/* Toast Notifications */}
      <div className="toast-container" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} role="status" className={`toast ${t.isError ? 'error' : ''}`}>
            {t.msg}
          </div>
        ))}
      </div>
    </div>
  );
}
