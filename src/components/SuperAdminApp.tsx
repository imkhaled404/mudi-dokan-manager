'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Banknote,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  KeyRound,
  Layers,
  LogOut,
  Menu,
  MessageCircle,
  Moon,
  PauseCircle,
  Pencil,
  Phone,
  PlayCircle,
  Plus,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Store,
  Sun,
  Trash2,
  TrendingUp,
  UserPlus,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import type {
  AdminOverviewData,
  AdminShopSummary,
  PaymentRequest,
  ShopRegistration,
} from '@/lib/types';
import { SAAS_PLANS, type PlanCode, getPlanByCode } from '@/lib/plans';
import {
  downloadCsv,
  formatBnDateMedium,
  formatBnHeaderDate,
  formatTaka,
  normalizeBdPhone,
  toBnDigits,
  toISODateLocal,
} from '@/lib/format';

interface SuperAdminAppProps {
  onLoggedOut: () => void;
  onEnterShop: () => void;
}

type AdminTab = 'shops' | 'registrations' | 'requests' | 'plans' | 'payments' | 'security';

export default function SuperAdminApp({
  onLoggedOut,
  onEnterShop,
}: SuperAdminAppProps) {
  const [data, setData] = useState<AdminOverviewData | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<AdminTab>('shops');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark'>('light');

  // Filters
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'suspended'>('all');
  const [planFilter, setPlanFilter] = useState<string>('all');

  // Modals
  const [createOpen, setCreateOpen] = useState(false);
  const [editShop, setEditShop] = useState<AdminShopSummary | null>(null);
  const [payShop, setPayShop] = useState<AdminShopSummary | null>(null);
  const [passModalOpen, setPassModalOpen] = useState(false);
  const [createdCreds, setCreatedCreds] = useState<{
    shopName: string;
    username: string;
    password: string;
    phone: string;
  } | null>(null);

  // Create form state
  const [fShopName, setFShopName] = useState('');
  const [fOwnerName, setFOwnerName] = useState('');
  const [fPhone, setFPhone] = useState('');
  const [fAddress, setFAddress] = useState('');
  const [fUsername, setFUsername] = useState('');
  const [fPassword, setFPassword] = useState('');
  const [fPlanCode, setFPlanCode] = useState<PlanCode>('free');
  const [fEnforceLimit, setFEnforceLimit] = useState(true);
  const [fSeedDemo, setFSeedDemo] = useState(false);

  // Edit form state
  const [eShopName, setEShopName] = useState('');
  const [eOwnerName, setEOwnerName] = useState('');
  const [ePhone, setEPhone] = useState('');
  const [eAddress, setEAddress] = useState('');
  const [ePlanCode, setEPlanCode] = useState<PlanCode>('free');
  const [eEnforceLimit, setEEnforceLimit] = useState(true);
  const [eStatus, setEStatus] = useState<'active' | 'suspended'>('active');
  const [eBillingStatus, setEBillingStatus] = useState<'free' | 'paid' | 'due'>('free');
  const [eNextBilling, setENextBilling] = useState('');
  const [eNewPassword, setENewPassword] = useState('');

  // Manual Payment form state
  const [pAmount, setPAmount] = useState('');
  const [pPlanCode, setPPlanCode] = useState<PlanCode>('starter');
  const [pMonth, setPMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [pMethod, setPMethod] = useState('বিকাশ');
  const [pNextDate, setPNextDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 30);
    return toISODateLocal(d);
  });
  const [pNote, setPNote] = useState('');

  // Platform Payment Numbers settings form
  const [bkashNum, setBkashNum] = useState('');
  const [bkashType, setBkashType] = useState('');
  const [nagadNum, setNagadNum] = useState('');
  const [nagadType, setNagadType] = useState('');
  const [rocketNum, setRocketNum] = useState('');
  const [supportPhone, setSupportPhone] = useState('');
  const [payInstr, setPayInstr] = useState('');
  const [regFeeSetting, setRegFeeSetting] = useState('100');

  // Admin password form
  const [curPass, setCurPass] = useState('');
  const [newPass, setNewPass] = useState('');

  const [saving, setSaving] = useState(false);
  const [toasts, setToasts] = useState<Array<{ id: number; msg: string; isError?: boolean }>>([]);

  const addToast = useCallback((msg: string, isError = false) => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev, { id, msg, isError }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const loadData = useCallback(async () => {
    const res = await fetch('/api/admin/overview', { cache: 'no-store' });
    if (res.status === 401 || res.status === 403) {
      onLoggedOut();
      return;
    }
    if (res.ok) {
      const json: AdminOverviewData = await res.json();
      setData(json);
      setBkashNum(json.platformSettings.bkashNumber);
      setBkashType(json.platformSettings.bkashType);
      setNagadNum(json.platformSettings.nagadNumber);
      setNagadType(json.platformSettings.nagadType);
      setRocketNum(json.platformSettings.rocketNumber);
      setSupportPhone(json.platformSettings.supportPhone);
      setPayInstr(json.platformSettings.paymentInstruction);
      setRegFeeSetting(String(json.platformSettings.registrationFee ?? 100));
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

  async function handleImpersonate(shopId: number) {
    const res = await fetch('/api/admin/impersonate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ shopId }),
    });
    if (res.ok) {
      onEnterShop();
    } else {
      addToast('দোকানে প্রবেশ করা যায়নি।', true);
    }
  }

  async function handleCreateShop(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/admin/shops', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          shopName: fShopName,
          ownerName: fOwnerName,
          shopPhone: fPhone,
          shopAddress: fAddress,
          username: fUsername,
          password: fPassword,
          planCode: fPlanCode,
          enforceLimit: fEnforceLimit,
          seedDemo: fSeedDemo,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        addToast(json.error || 'দোকান তৈরি করা যায়নি।', true);
      } else {
        setCreatedCreds({
          shopName: fShopName,
          username: fUsername.trim().toLowerCase(),
          password: fPassword,
          phone: fPhone,
        });
        setCreateOpen(false);
        setFShopName('');
        setFOwnerName('');
        setFPhone('');
        setFAddress('');
        setFUsername('');
        setFPassword('');
        setFPlanCode('free');
        setFEnforceLimit(true);
        setFSeedDemo(false);
        await loadData();
        addToast('নতুন দোকানের অ্যাকাউন্ট তৈরি হয়েছে!');
      }
    } finally {
      setSaving(false);
    }
  }

  function openEditModal(shop: AdminShopSummary) {
    setEShopName(shop.shopName);
    setEOwnerName(shop.ownerName);
    setEPhone(shop.shopPhone);
    setEAddress(shop.shopAddress);
    setEPlanCode(shop.planCode);
    setEEnforceLimit(shop.enforceLimit);
    setEStatus(shop.status);
    setEBillingStatus(shop.billingStatus);
    setENextBilling(shop.nextBillingDate || '');
    setENewPassword('');
    setEditShop(shop);
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editShop) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/shops/${editShop.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          shopName: eShopName,
          ownerName: eOwnerName,
          shopPhone: ePhone,
          shopAddress: eAddress,
          planCode: ePlanCode,
          enforceLimit: eEnforceLimit,
          status: eStatus,
          billingStatus: eBillingStatus,
          nextBillingDate: eNextBilling || null,
          newPassword: eNewPassword || undefined,
        }),
      });
      if (!res.ok) {
        const json = await res.json();
        addToast(json.error || 'আপডেট ব্যর্থ হয়েছে।', true);
      } else {
        setEditShop(null);
        await loadData();
        addToast('দোকানের তথ্য ও প্যাকেজ আপডেট হয়েছে।');
      }
    } finally {
      setSaving(false);
    }
  }

  async function toggleSuspend(shop: AdminShopSummary) {
    const nextStatus = shop.status === 'active' ? 'suspended' : 'active';
    const res = await fetch(`/api/admin/shops/${shop.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: nextStatus }),
    });
    if (res.ok) {
      await loadData();
      addToast(
        nextStatus === 'suspended'
          ? `${shop.shopName} সাময়িকভাবে স্থগিত করা হয়েছে।`
          : `${shop.shopName} পুনরায় সচল করা হয়েছে।`
      );
    }
  }

  async function handleDeleteShop(shop: AdminShopSummary) {
    if (
      !confirm(
        `"${shop.shopName}" এবং এর সব হিসাব-নিকাশ স্থায়ীভাবে মুছে ফেলতে চান? এটি ফেরত আনা যাবে না।`
      )
    ) {
      return;
    }
    const res = await fetch(`/api/admin/shops/${shop.id}`, { method: 'DELETE' });
    if (res.ok) {
      await loadData();
      addToast(`"${shop.shopName}" মুছে ফেলা হয়েছে।`);
    }
  }

  function openPayModal(shop: AdminShopSummary) {
    setPPlanCode(shop.effectivePlanCode);
    setPAmount(String(shop.monthlyFee || getPlanByCode(shop.effectivePlanCode).monthlyFee));
    setPMonth(new Date().toISOString().slice(0, 7));
    setPMethod('বিকাশ');
    const d = new Date();
    d.setDate(d.getDate() + 30);
    setPNextDate(toISODateLocal(d));
    setPNote('');
    setPayShop(shop);
  }

  async function handleRecordPayment(e: React.FormEvent) {
    e.preventDefault();
    if (!payShop) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/shops/${payShop.id}/payments`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          planCode: pPlanCode,
          amount: Number(pAmount),
          billingMonth: pMonth,
          method: pMethod,
          nextBillingDate: pNextDate,
          note: pNote,
        }),
      });
      if (!res.ok) {
        const json = await res.json();
        addToast(json.error || 'বিল সংরক্ষণ করা যায়নি।', true);
      } else {
        setPayShop(null);
        await loadData();
        addToast(`${payShop.shopName}-এর মাসিক বিল সংরক্ষিত হয়েছে।`);
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleReviewRequest(reqItem: PaymentRequest, decision: 'approved' | 'rejected') {
    let adminNote = '';
    if (decision === 'rejected') {
      const reason = prompt('বাতিল করার কারণ লিখুন (যেমন: TrxID মেলেনি):');
      if (reason === null) return;
      adminNote = reason;
    }
    const res = await fetch(`/api/admin/payment-requests/${reqItem.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ decision, adminNote }),
    });
    const json = await res.json();
    if (!res.ok) {
      addToast(json.error || 'আপডেট করা যায়নি।', true);
    } else {
      await loadData();
      addToast(
        decision === 'approved'
          ? `${reqItem.shopName}-এর বিল অনুমোদিত ও প্যাকেজ সক্রিয় হয়েছে!`
          : `${reqItem.shopName}-এর রিকোয়েস্ট বাতিল করা হয়েছে।`
      );
    }
  }

  async function handleReviewRegistration(
    reg: ShopRegistration,
    decision: 'approved' | 'rejected'
  ) {
    const chosenPlan = getPlanByCode(reg.selectedPlanCode || 'free');
    const totalPayable = reg.totalPayable || reg.regFee + (reg.planFee || 0);
    let adminNote = '';
    if (decision === 'rejected') {
      const reason = prompt('বাতিল করার কারণ লিখুন (যেমন: পেমেন্ট TrxID মেলেনি):');
      if (reason === null) return;
      adminNote = reason;
    } else {
      if (
        !confirm(
          `"${reg.shopName}" (${reg.desiredUsername})-এর নির্বাচিত "${chosenPlan.nameBn}" প্যাকেজ ও মোট ${formatTaka(totalPayable)} (রেজি ${formatTaka(reg.regFee)} + প্যাকেজ ${formatTaka(reg.planFee || 0)}) পেমেন্ট যাচাই করে দোকানটি অনুমোদন ও চালু করতে চান?`
        )
      ) {
        return;
      }
    }

    const res = await fetch(`/api/admin/registrations/${reg.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        decision,
        adminNote,
        planCode: reg.selectedPlanCode || 'free',
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      addToast(json.error || 'আবেদন আপডেট করা যায়নি।', true);
    } else {
      await loadData();
      addToast(
        decision === 'approved'
          ? `"${reg.shopName}" (${chosenPlan.nameBn}) অনুমোদিত ও দোকান তৈরি সম্পন্ন হয়েছে!`
          : `"${reg.shopName}"-এর আবেদন বাতিল করা হয়েছে।`
      );
    }
  }

  function sendRegistrationWhatsapp(reg: ShopRegistration) {
    const phone = normalizeBdPhone(reg.shopPhone);
    if (!phone) {
      addToast('আবেদনকারীর মোবাইল নম্বর নেই।', true);
      return;
    }
    const chosenPlan = getPlanByCode(reg.selectedPlanCode || 'free');
    const msg =
      reg.status === 'approved'
        ? `আসসালামু আলাইকুম ${reg.ownerName},\nঅভিনন্দন! আপনার "${reg.shopName}"-এর মুদি দোকান ম্যানেজার (${chosenPlan.nameBn} প্যাকেজ) অ্যাকাউন্ট অনুমোদিত ও চালু হয়েছে।\nলগইন লিংক: ${window.location.origin}\nইউজারনেম: ${reg.desiredUsername}\nআপনার দেওয়া পাসওয়ার্ড দিয়ে এখনই লগইন করতে পারবেন। ধন্যবাদ!`
        : `আসসালামু আলাইকুম ${reg.ownerName},\nআপনার "${reg.shopName}"-এর মুদি দোকান ম্যানেজার রেজিস্ট্রেশন আবেদন (${chosenPlan.nameBn} প্যাকেজ, TrxID: ${reg.trxId}) পেয়েছি। অনুমোদনের আগে কিছু তথ্য যাচাইয়ের জন্য যোগাযোগ করছি।`;
    window.open(`https://wa.me/${phone}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
  }

  async function handleSavePaymentSettings(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/admin/payment-settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          bkashNumber: bkashNum,
          bkashType,
          nagadNumber: nagadNum,
          nagadType,
          rocketNumber: rocketNum,
          supportPhone,
          paymentInstruction: payInstr,
          registrationFee: Number(regFeeSetting || 100),
        }),
      });
      if (res.ok) {
        await loadData();
        addToast('পেমেন্ট নম্বর ও রেজিস্ট্রেশন ফি সংরক্ষিত হয়েছে!');
      } else {
        addToast('সেভ করা যায়নি।', true);
      }
    } finally {
      setSaving(false);
    }
  }

  async function handleChangeAdminPassword(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/admin/password', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ currentPassword: curPass, newPassword: newPass }),
      });
      const json = await res.json();
      if (!res.ok) {
        addToast(json.error || 'পাসওয়ার্ড পরিবর্তন করা যায়নি।', true);
      } else {
        setPassModalOpen(false);
        setCurPass('');
        setNewPass('');
        addToast('সুপার অ্যাডমিন পাসওয়ার্ড আপডেট হয়েছে।');
      }
    } finally {
      setSaving(false);
    }
  }

  function sendBillingWhatsapp(shop: AdminShopSummary) {
    const phone = normalizeBdPhone(shop.shopPhone);
    if (!phone) {
      addToast('দোকানের মোবাইল নম্বর দেওয়া নেই।', true);
      return;
    }
    const payLines = [
      data?.platformSettings.bkashNumber ? `বিকাশ: ${data.platformSettings.bkashNumber}` : '',
      data?.platformSettings.nagadNumber ? `নগদ: ${data.platformSettings.nagadNumber}` : '',
    ]
      .filter(Boolean)
      .join(' | ');
    const msg = `আসসালামু আলাইকুম ${shop.ownerName},\nআপনার "${shop.shopName}"-এর মুদি দোকান ম্যানেজার (${shop.effectivePlanName} প্যাকেজ) মাসিক চার্জ ${formatTaka(shop.monthlyFee)} পরিশোধের অনুরোধ করছি।\n${payLines}\nটাকা পাঠিয়ে অ্যাপের "প্যাকেজ ও বিল" থেকে TrxID জমা দিন। ধন্যবাদ।`;
    window.open(`https://wa.me/${phone}?text=${encodeURIComponent(msg)}`, '_blank', 'noopener,noreferrer');
  }

  const filteredShops = useMemo(() => {
    if (!data) return [];
    const q = search.trim().toLowerCase();
    return data.shops.filter((s) => {
      if (statusFilter !== 'all' && s.status !== statusFilter) return false;
      if (planFilter !== 'all' && s.effectivePlanCode !== planFilter) return false;
      if (
        q &&
        !s.shopName.toLowerCase().includes(q) &&
        !s.ownerName.toLowerCase().includes(q) &&
        !s.username.toLowerCase().includes(q) &&
        !s.shopPhone.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [data, search, statusFilter, planFilter]);

  const planCounts = useMemo(() => {
    const map: Record<PlanCode, number> = {
      free: 0,
      starter: 0,
      standard: 0,
      pro: 0,
      unlimited: 0,
    };
    if (data) {
      for (const s of data.shops) {
        map[s.effectivePlanCode] = (map[s.effectivePlanCode] || 0) + 1;
      }
    }
    return map;
  }, [data]);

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
          <ShieldCheck size={24} />
        </div>
        <span style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>
          সুপার অ্যাডমিন প্যানেল লোড হচ্ছে...
        </span>
      </div>
    );
  }

  return (
    <div className="app-shell">
      {mobileMenuOpen && (
        <div className="sidebar-scrim" onClick={() => setMobileMenuOpen(false)} />
      )}

      {/* Sidebar */}
      <aside className={`sidebar ${mobileMenuOpen ? 'mobile-open' : ''}`}>
        <div className="sidebar-brand">
          <div className="brand-logo">
            <ShieldCheck size={20} />
          </div>
          <div className="brand-text">
            <strong>মুদি SaaS</strong>
            <span>সুপার অ্যাডমিন প্যানেল</span>
          </div>
        </div>

        <nav className="sidebar-nav">
          <button
            id="admin-nav-shops"
            type="button"
            className={`nav-item ${activeTab === 'shops' ? 'active' : ''}`}
            onClick={() => {
              setActiveTab('shops');
              setMobileMenuOpen(false);
            }}
          >
            <Store size={18} />
            <span>সকল দোকান ({toBnDigits(data.stats.totalShops)})</span>
          </button>

          <button
            id="admin-nav-registrations"
            type="button"
            className={`nav-item ${activeTab === 'registrations' ? 'active' : ''}`}
            onClick={() => {
              setActiveTab('registrations');
              setMobileMenuOpen(false);
            }}
          >
            <UserPlus size={18} />
            <span>রেজিস্ট্রেশন আবেদন</span>
            {data.stats.pendingRegistrationsCount > 0 && (
              <span className="nav-badge">{toBnDigits(data.stats.pendingRegistrationsCount)}</span>
            )}
          </button>

          <button
            id="admin-nav-requests"
            type="button"
            className={`nav-item ${activeTab === 'requests' ? 'active' : ''}`}
            onClick={() => {
              setActiveTab('requests');
              setMobileMenuOpen(false);
            }}
          >
            <Banknote size={18} />
            <span>মাসিক বিল রিকোয়েস্ট</span>
            {data.stats.pendingRequestsCount > 0 && (
              <span className="nav-badge">{toBnDigits(data.stats.pendingRequestsCount)}</span>
            )}
          </button>

          <button
            id="admin-nav-plans"
            type="button"
            className={`nav-item ${activeTab === 'plans' ? 'active' : ''}`}
            onClick={() => {
              setActiveTab('plans');
              setMobileMenuOpen(false);
            }}
          >
            <Layers size={18} />
            <span>প্যাকেজ ও পেমেন্ট নম্বর</span>
          </button>

          <button
            id="admin-nav-payments"
            type="button"
            className={`nav-item ${activeTab === 'payments' ? 'active' : ''}`}
            onClick={() => {
              setActiveTab('payments');
              setMobileMenuOpen(false);
            }}
          >
            <CreditCard size={18} />
            <span>বিল ও পেমেন্ট ইতিহাস</span>
          </button>

          <button
            id="admin-nav-security"
            type="button"
            className={`nav-item ${activeTab === 'security' ? 'active' : ''}`}
            onClick={() => {
              setActiveTab('security');
              setMobileMenuOpen(false);
            }}
          >
            <ShieldAlert size={18} />
            <span>সিকিউরিটি ও অডিট লগ</span>
          </button>
        </nav>

        <div className="sidebar-footer">
          <button
            type="button"
            className="nav-item"
            onClick={() => setPassModalOpen(true)}
          >
            <KeyRound size={18} />
            <span>পাসওয়ার্ড বদলান</span>
          </button>
          <button
            type="button"
            className="nav-item"
            style={{ color: '#f87171' }}
            onClick={handleLogout}
          >
            <LogOut size={18} />
            <span>লগআউট</span>
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <div className="main-area">
        <header className="top-header">
          <div className="header-left">
            <button
              type="button"
              className="menu-toggle-btn"
              onClick={() => setMobileMenuOpen((v) => !v)}
              aria-label="মেনু"
            >
              <Menu size={18} />
            </button>
            <div className="header-title">
              <h2>
                {activeTab === 'shops'
                  ? 'সুপার অ্যাডমিন · দোকান'
                  : activeTab === 'registrations'
                    ? 'নতুন দোকান রেজিস্ট্রেশন আবেদন'
                    : activeTab === 'requests'
                      ? 'মাসিক বিল রিকোয়েস্ট'
                      : activeTab === 'plans'
                        ? 'প্যাকেজ ও পেমেন্ট নম্বর'
                        : activeTab === 'payments'
                          ? 'পেমেন্ট ইতিহাস'
                          : 'সিকিউরিটি ও অডিট লগ'}
              </h2>
              <span>{formatBnHeaderDate()}</span>
            </div>
          </div>

          <div className="header-actions">
            <button
              id="create-shop-btn"
              type="button"
              className="btn btn-primary btn-sm"
              onClick={() => setCreateOpen(true)}
            >
              <Plus size={15} />
              <span>নতুন দোকান</span>
            </button>

            <button
              type="button"
              className="icon-btn"
              onClick={toggleTheme}
              title={theme === 'light' ? 'ডার্ক মোড' : 'লাইট মোড'}
            >
              {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
            </button>

            <button
              type="button"
              className="btn btn-outline btn-sm hide-mobile"
              onClick={handleLogout}
            >
              <LogOut size={15} />
              লগআউট
            </button>
          </div>
        </header>

        <main className="page-content">
          {/* Newly Created Credentials Banner */}
          {createdCreds && (
            <div
              className="card card-pad"
              style={{
                borderColor: 'var(--green)',
                background: 'var(--green-soft)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                flexWrap: 'wrap',
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 700, color: 'var(--green)' }}>
                  <CheckCircle2 size={18} />
                  নতুন দোকান &quot;{createdCreds.shopName}&quot; তৈরি হয়েছে!
                </div>
                <div style={{ fontSize: 13.5, marginTop: 4 }}>
                  ইউজারনেম: <code>{createdCreds.username}</code> · পাসওয়ার্ড:{' '}
                  <code>{createdCreds.password}</code>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    const txt = `মুদি – দোকান ম্যানেজার লগইন তথ্য (${createdCreds.shopName})\nলিংক: ${window.location.origin}\nইউজারনেম: ${createdCreds.username}\nপাসওয়ার্ড: ${createdCreds.password}`;
                    navigator.clipboard.writeText(txt);
                    addToast('লগইন তথ্য কপি হয়েছে!');
                  }}
                >
                  <Copy size={14} />
                  কপি
                </button>
                {createdCreds.phone && (
                  <button
                    className="btn btn-whatsapp btn-sm"
                    onClick={() => {
                      const ph = normalizeBdPhone(createdCreds.phone);
                      const txt = `আসসালামু আলাইকুম,\nআপনার "${createdCreds.shopName}"-এর মুদি দোকান ম্যানেজার অ্যাকাউন্ট চালু হয়েছে!\nলিংক: ${window.location.origin}\nইউজারনেম: ${createdCreds.username}\nপাসওয়ার্ড: ${createdCreds.password}`;
                      window.open(`https://wa.me/${ph}?text=${encodeURIComponent(txt)}`, '_blank', 'noopener,noreferrer');
                    }}
                  >
                    <MessageCircle size={14} />
                    WhatsApp
                  </button>
                )}
                <button className="btn-icon" onClick={() => setCreatedCreds(null)}>
                  <X size={16} />
                </button>
              </div>
            </div>
          )}

          {/* 4 SaaS Overview KPI Cards */}
          <section className="kpi-grid-4">
            <div className="kpi-card accent">
              <div className="kpi-top">
                <span className="kpi-label">মোট দোকান</span>
                <span className="kpi-icon">
                  <Building2 size={16} />
                </span>
              </div>
              <div className="kpi-value">{toBnDigits(data.stats.totalShops)}</div>
              <div className="kpi-sub">
                {toBnDigits(data.stats.activeShops)} সক্রিয় · {toBnDigits(data.stats.suspendedShops)} স্থগিত
              </div>
            </div>

            <div className="kpi-card">
              <div className="kpi-top">
                <span className="kpi-label">মাসিক আয় (MRR)</span>
                <span className="kpi-icon orange">
                  <TrendingUp size={16} />
                </span>
              </div>
              <div className="kpi-value">{formatTaka(data.stats.estimatedMrr)}</div>
              <div className="kpi-sub">সক্রিয় প্যাকেজ অনুযায়ী</div>
            </div>

            <div className="kpi-card clickable" onClick={() => setActiveTab('requests')}>
              <div className="kpi-top">
                <span className="kpi-label">এই মাসে আদায়</span>
                <span className="kpi-icon green">
                  <Banknote size={16} />
                </span>
              </div>
              <div className="kpi-value green">{formatTaka(data.stats.collectedThisMonth)}</div>
              <div className="kpi-sub">
                {toBnDigits(data.stats.pendingRequestsCount)}টি রিকোয়েস্ট অপেক্ষায়
              </div>
            </div>

            <div className="kpi-card">
              <div className="kpi-top">
                <span className="kpi-label">মোট ক্রেতা</span>
                <span className="kpi-icon amber">
                  <Users size={16} />
                </span>
              </div>
              <div className="kpi-value">{toBnDigits(data.stats.totalCustomers)}</div>
              <div className="kpi-sub">সব দোকান মিলিয়ে</div>
            </div>
          </section>

          {/* TAB 1: SHOPS MANAGEMENT */}
          {activeTab === 'shops' && (
            <>
              <div
                style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))',
                  gap: 10,
                }}
              >
                {SAAS_PLANS.map((plan) => (
                  <button
                    key={plan.code}
                    type="button"
                    className={`kpi-card clickable ${
                      planFilter === plan.code ? 'selected' : ''
                    }`}
                    style={{ padding: '11px 13px', textAlign: 'left', gap: 4 }}
                    onClick={() =>
                      setPlanFilter((cur) => (cur === plan.code ? 'all' : plan.code))
                    }
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 4 }}>
                      <strong style={{ fontSize: 13.5 }}>{plan.nameBn}</strong>
                      <span className="pill pill-brand">
                        {plan.monthlyFee === 0 ? 'ফ্রি' : `${formatTaka(plan.monthlyFee)}/মাস`}
                      </span>
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>{plan.rangeLabelBn}</div>
                    <div style={{ fontSize: 12, fontWeight: 600 }}>
                      {toBnDigits(planCounts[plan.code])}টি দোকান
                    </div>
                  </button>
                ))}
              </div>

              <div className="filter-bar">
                <div className="input-icon-wrap" style={{ flex: '1 1 200px' }}>
                  <Search size={16} className="input-icon-left" />
                  <input
                    className="input"
                    placeholder="দোকান, মালিক, ইউজারনেম বা ফোন খুঁজুন"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                  />
                </div>
                <div className="segmented">
                  <button
                    type="button"
                    className={`seg-btn ${statusFilter === 'all' ? 'active' : ''}`}
                    onClick={() => setStatusFilter('all')}
                  >
                    সব
                  </button>
                  <button
                    type="button"
                    className={`seg-btn ${statusFilter === 'active' ? 'active' : ''}`}
                    onClick={() => setStatusFilter('active')}
                  >
                    সক্রিয়
                  </button>
                  <button
                    type="button"
                    className={`seg-btn ${statusFilter === 'suspended' ? 'active' : ''}`}
                    onClick={() => setStatusFilter('suspended')}
                  >
                    স্থগিত
                  </button>
                </div>
              </div>

              {/* Shops Table (Responsive Mobile Cards!) */}
              <div className="card" style={{ overflow: 'hidden' }}>
                <div className="table-wrap">
                  <table className="data-table mobile-cards">
                    <thead>
                      <tr>
                        <th>দোকান ও মালিক</th>
                        <th>লগইন ও ফোন</th>
                        <th>ক্রেতা ও সীমা</th>
                        <th>প্যাকেজ ও চার্জ</th>
                        <th>বিল ও স্ট্যাটাস</th>
                        <th className="text-right">কন্ট্রোল</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredShops.map((shop) => {
                        const pct = shop.maxCustomers
                          ? Math.min(100, Math.round((shop.customerCount / shop.maxCustomers) * 100))
                          : 0;
                        return (
                          <tr key={shop.id}>
                            <td data-primary="true">
                              <div style={{ fontWeight: 700, fontSize: 15.5 }}>{shop.shopName}</div>
                              <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                                {shop.ownerName}
                                {shop.shopAddress ? ` · ${shop.shopAddress}` : ''}
                              </div>
                            </td>
                            <td data-label="লগইন ও ফোন">
                              <div>
                                <code
                                  style={{
                                    background: 'var(--surface-hover)',
                                    padding: '2px 7px',
                                    borderRadius: 6,
                                    fontSize: 12.5,
                                    fontWeight: 700,
                                  }}
                                >
                                  {shop.username}
                                </code>
                                <div style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 2 }}>
                                  {shop.shopPhone || 'ফোন নেই'}
                                </div>
                              </div>
                            </td>
                            <td data-label="ক্রেতা ও সীমা">
                              <div>
                                <div style={{ fontWeight: 700, fontSize: 13.5 }}>
                                  {toBnDigits(shop.customerCount)}
                                  {shop.maxCustomers
                                    ? ` / ${toBnDigits(shop.maxCustomers)} জন`
                                    : ' জন (আনলিমিটেড)'}
                                </div>
                                {shop.maxCustomers && (
                                  <div
                                    style={{
                                      width: 100,
                                      height: 5,
                                      borderRadius: 99,
                                      background: 'var(--surface-hover)',
                                      marginTop: 4,
                                      marginLeft: 'auto',
                                      overflow: 'hidden',
                                    }}
                                  >
                                    <div
                                      style={{
                                        width: `${pct}%`,
                                        height: '100%',
                                        background: pct >= 90 ? 'var(--red)' : 'var(--brand)',
                                      }}
                                    />
                                  </div>
                                )}
                              </div>
                            </td>
                            <td data-label="প্যাকেজ ও চার্জ">
                              <div>
                                <span className="pill pill-brand">{shop.effectivePlanName}</span>
                                <div style={{ fontWeight: 700, fontSize: 13, marginTop: 3 }}>
                                  {shop.monthlyFee === 0
                                    ? 'ফ্রি (৳০/মাস)'
                                    : `${formatTaka(shop.monthlyFee)}/মাস`}
                                </div>
                              </div>
                            </td>
                            <td data-label="স্ট্যাটাস">
                              <div style={{ display: 'flex', gap: 5, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                                <span
                                  className={`pill ${
                                    shop.status === 'active' ? 'pill-green' : 'pill-red'
                                  }`}
                                >
                                  {shop.status === 'active' ? 'সক্রিয়' : 'স্থগিত'}
                                </span>
                                <span
                                  className={`pill ${
                                    shop.billingStatus === 'free'
                                      ? 'pill-neutral'
                                      : shop.billingStatus === 'paid'
                                        ? 'pill-blue'
                                        : 'pill-amber'
                                  }`}
                                >
                                  {shop.billingStatus === 'free'
                                    ? 'ফ্রি'
                                    : shop.billingStatus === 'paid'
                                      ? 'পরিশোধিত'
                                      : 'বিল বাকি'}
                                </span>
                              </div>
                            </td>
                            <td className="text-right" data-actions="true">
                              <div
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: 6,
                                  flexWrap: 'wrap',
                                  justifyContent: 'flex-end',
                                }}
                              >
                                <button
                                  className="btn btn-primary btn-xs"
                                  onClick={() => handleImpersonate(shop.id)}
                                >
                                  <ExternalLink size={13} />
                                  দোকানে ঢুকুন
                                </button>
                                <button
                                  className="btn btn-secondary btn-xs"
                                  onClick={() => openPayModal(shop)}
                                >
                                  <Banknote size={13} />
                                  বিল আদায়
                                </button>
                                {shop.monthlyFee > 0 && shop.shopPhone && (
                                  <button
                                    className="btn btn-whatsapp btn-xs"
                                    title="WhatsApp-এ বিল রিমাইন্ডার"
                                    onClick={() => sendBillingWhatsapp(shop)}
                                  >
                                    <MessageCircle size={13} />
                                  </button>
                                )}
                                <button
                                  className="btn-icon"
                                  title="সম্পাদনা"
                                  onClick={() => openEditModal(shop)}
                                >
                                  <Pencil size={15} />
                                </button>
                                <button
                                  className="btn-icon"
                                  title={shop.status === 'active' ? 'স্থগিত করুন' : 'সচল করুন'}
                                  onClick={() => toggleSuspend(shop)}
                                >
                                  {shop.status === 'active' ? (
                                    <PauseCircle size={15} />
                                  ) : (
                                    <PlayCircle size={15} style={{ color: 'var(--green)' }} />
                                  )}
                                </button>
                                <button
                                  className="btn-icon danger"
                                  title="মুছুন"
                                  onClick={() => handleDeleteShop(shop)}
                                >
                                  <Trash2 size={15} />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}

          {/* TAB 1.5: SELF-REGISTERED SHOP APPLICATIONS */}
          {activeTab === 'registrations' && (
            <div className="card" style={{ overflow: 'hidden' }}>
              <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border)' }}>
                <h3 style={{ fontSize: 16.5, fontWeight: 700 }}>
                  ওয়েবসাইট থেকে জমা দেওয়া নতুন দোকান রেজিস্ট্রেশন আবেদন
                </h3>
                <p style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                  দোকানদারের নির্বাচিত প্যাকেজ ও পেমেন্ট (TrxID) যাচাই করে ১ ক্লিকে অনুমোদন করলেই সেই প্যাকেজসহ দোকানটি চালু হয়ে যাবে।
                </p>
              </div>
              <div className="table-wrap">
                <table className="data-table mobile-cards">
                  <thead>
                    <tr>
                      <th>দোকান ও মালিক</th>
                      <th>যোগাযোগ ও ইউজারনেম</th>
                      <th>প্যাকেজ ও মোট পেমেন্ট</th>
                      <th>TrxID</th>
                      <th>স্ট্যাটাস</th>
                      <th className="text-right">অ্যাকশন</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.shopRegistrations.length === 0 ? (
                      <tr>
                        <td colSpan={6} style={{ textAlign: 'center', padding: 28, color: 'var(--text-muted)' }}>
                          এখনও কোনো নতুন দোকান রেজিস্ট্রেশন আবেদন জমা পড়েনি।
                        </td>
                      </tr>
                    ) : (
                      data.shopRegistrations.map((reg) => {
                        const chosenPlan = getPlanByCode(reg.selectedPlanCode || 'free');
                        const totalPayable = reg.totalPayable || reg.regFee + (reg.planFee || 0);
                        return (
                        <tr key={reg.id}>
                          <td data-primary="true">
                            <strong style={{ fontSize: 15 }}>{reg.shopName}</strong>
                            <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                              {reg.ownerName}
                              {reg.shopAddress ? ` · ${reg.shopAddress}` : ''} ·{' '}
                              {formatBnDateMedium(reg.createdAt)}
                            </div>
                          </td>
                          <td data-label="ফোন ও ইউজারনেম">
                            <div>
                              <code
                                style={{
                                  background: 'var(--surface-hover)',
                                  padding: '2px 7px',
                                  borderRadius: 6,
                                  fontSize: 12.5,
                                  fontWeight: 700,
                                }}
                              >
                                {reg.desiredUsername}
                              </code>
                              <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 2 }}>
                                {reg.shopPhone}
                              </div>
                            </div>
                          </td>
                          <td data-label="প্যাকেজ ও পেমেন্ট">
                            <div>
                              <span className="pill pill-brand" style={{ marginBottom: 4 }}>
                                {chosenPlan.nameBn} ({chosenPlan.monthlyFee === 0 ? 'ফ্রি' : `${formatTaka(chosenPlan.monthlyFee)}/মাস`})
                              </span>
                              <div>
                                <strong>
                                  মোট {formatTaka(totalPayable)} ({reg.paymentMethod})
                                </strong>
                              </div>
                              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                                রেজি {formatTaka(reg.regFee)} + প্যাকেজ {formatTaka(reg.planFee || 0)} · প্রেরক: {reg.senderPhone}
                              </div>
                            </div>
                          </td>
                          <td data-label="TrxID">
                            <code style={{ fontWeight: 700, fontSize: 13 }}>{reg.trxId}</code>
                          </td>
                          <td data-label="স্ট্যাটাস">
                            <span
                              className={`pill ${
                                reg.status === 'approved'
                                  ? 'pill-green'
                                  : reg.status === 'rejected'
                                    ? 'pill-red'
                                    : 'pill-amber'
                              }`}
                            >
                              {reg.status === 'approved'
                                ? 'অনুমোদিত'
                                : reg.status === 'rejected'
                                  ? 'বাতিল'
                                  : 'অপেক্ষমাণ'}
                            </span>
                          </td>
                          <td className="text-right" data-actions="true">
                            <div
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: 6,
                                flexWrap: 'wrap',
                                justifyContent: 'flex-end',
                              }}
                            >
                              <a
                                href={`tel:${reg.shopPhone}`}
                                className="btn btn-secondary btn-xs"
                                title="সরাসরি কল করুন"
                              >
                                <Phone size={13} />
                                কল
                              </a>
                              <button
                                type="button"
                                className="btn btn-whatsapp btn-xs"
                                title="WhatsApp-এ যোগাযোগ করুন"
                                onClick={() => sendRegistrationWhatsapp(reg)}
                              >
                                <MessageCircle size={13} />
                                WhatsApp
                              </button>
                              {reg.status === 'pending' && (
                                <>
                                  <button
                                    type="button"
                                    className="btn btn-primary btn-xs"
                                    onClick={() => handleReviewRegistration(reg, 'approved')}
                                  >
                                    <Check size={13} />
                                    অনুমোদন ও চালু
                                  </button>
                                  <button
                                    type="button"
                                    className="btn btn-danger-soft btn-xs"
                                    onClick={() => handleReviewRegistration(reg, 'rejected')}
                                  >
                                    <XCircle size={13} />
                                    বাতিল
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 2: PAYMENT REQUESTS APPROVAL */}
          {activeTab === 'requests' && (
            <div className="card" style={{ overflow: 'hidden' }}>
              <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border)' }}>
                <h3 style={{ fontSize: 16.5, fontWeight: 700 }}>
                  দোকান মালিকদের জমা দেওয়া বিল পেমেন্ট রিকোয়েস্ট
                </h3>
                <p style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                  বিকাশ/নগদ/রকেট TrxID যাচাই করে ১ ক্লিকে অনুমোদন করলেই প্যাকেজ স্বয়ংক্রিয়ভাবে চালু হয়ে যাবে।
                </p>
              </div>
              <div className="table-wrap">
                <table className="data-table mobile-cards">
                  <thead>
                    <tr>
                      <th>দোকান</th>
                      <th>প্যাকেজ ও বিল</th>
                      <th>মাধ্যম ও প্রেরক</th>
                      <th>TrxID</th>
                      <th>স্ট্যাটাস</th>
                      <th className="text-right">সিদ্ধান্ত</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.paymentRequests.length === 0 ? (
                      <tr>
                        <td colSpan={6} style={{ textAlign: 'center', padding: 28, color: 'var(--text-muted)' }}>
                          এখনও কোনো পেমেন্ট রিকোয়েস্ট জমা পড়েনি।
                        </td>
                      </tr>
                    ) : (
                      data.paymentRequests.map((r) => (
                        <tr key={r.id}>
                          <td data-primary="true">
                            <strong>{r.shopName}</strong>
                            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                              {r.ownerName} · {formatBnDateMedium(r.createdAt)}
                            </div>
                          </td>
                          <td data-label="প্যাকেজ ও বিল">
                            <div>
                              <span className="pill pill-brand">{getPlanByCode(r.planCode).nameBn}</span>
                              <div style={{ fontWeight: 700, marginTop: 2 }}>
                                {formatTaka(r.amount)} ({r.billingMonth})
                              </div>
                            </div>
                          </td>
                          <td data-label="মাধ্যম ও প্রেরক">
                            <div>
                              <strong>{r.method}</strong>
                              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{r.senderPhone}</div>
                            </div>
                          </td>
                          <td data-label="TrxID">
                            <code style={{ fontWeight: 700, fontSize: 13 }}>{r.trxId}</code>
                          </td>
                          <td data-label="স্ট্যাটাস">
                            <span
                              className={`pill ${
                                r.status === 'approved'
                                  ? 'pill-green'
                                  : r.status === 'rejected'
                                    ? 'pill-red'
                                    : 'pill-amber'
                              }`}
                            >
                              {r.status === 'approved'
                                ? 'অনুমোদিত'
                                : r.status === 'rejected'
                                  ? 'বাতিল'
                                  : 'অপেক্ষমাণ'}
                            </span>
                          </td>
                          <td className="text-right" data-actions="true">
                            {r.status === 'pending' ? (
                              <div style={{ display: 'inline-flex', gap: 6, justifyContent: 'flex-end' }}>
                                <button
                                  className="btn btn-whatsapp btn-xs"
                                  onClick={() => handleReviewRequest(r, 'approved')}
                                >
                                  <Check size={14} />
                                  অনুমোদন
                                </button>
                                <button
                                  className="btn btn-danger-soft btn-xs"
                                  onClick={() => handleReviewRequest(r, 'rejected')}
                                >
                                  <XCircle size={14} />
                                  বাতিল
                                </button>
                              </div>
                            ) : (
                              <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                                {r.adminNote || 'সম্পন্ন'}
                              </span>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 3: PLANS & PAYMENT RECEIVING NUMBERS */}
          {activeTab === 'plans' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <form className="card card-pad" onSubmit={handleSavePaymentSettings}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                  <Settings size={18} style={{ color: 'var(--brand)' }} />
                  <h3 style={{ fontSize: 17, fontWeight: 700 }}>
                    বিল গ্রহণের বিকাশ / নগদ / রকেট নম্বর সেটিংস
                  </h3>
                </div>
                <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 14 }}>
                  এখানে আপনার যে নম্বরগুলো সেভ করবেন, প্রতিটি দোকান মালিক তাদের &quot;প্যাকেজ ও বিল&quot; পেজে এই নম্বরগুলো দেখতে পাবে এবং টাকা পাঠিয়ে TrxID জমা দিতে পারবে।
                </p>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div className="form-grid-2">
                    <div className="field">
                      <label>বিকাশ নম্বর</label>
                      <input
                        className="input"
                        value={bkashNum}
                        onChange={(e) => setBkashNum(e.target.value)}
                        placeholder="017XX-XXXXXX"
                      />
                    </div>
                    <div className="field">
                      <label>বিকাশ ধরন</label>
                      <input
                        className="input"
                        value={bkashType}
                        onChange={(e) => setBkashType(e.target.value)}
                        placeholder="পার্সোনাল (Send Money) / মার্চেন্ট"
                      />
                    </div>
                  </div>

                  <div className="form-grid-2">
                    <div className="field">
                      <label>নগদ নম্বর</label>
                      <input
                        className="input"
                        value={nagadNum}
                        onChange={(e) => setNagadNum(e.target.value)}
                        placeholder="018XX-XXXXXX"
                      />
                    </div>
                    <div className="field">
                      <label>নগদ ধরন</label>
                      <input
                        className="input"
                        value={nagadType}
                        onChange={(e) => setNagadType(e.target.value)}
                        placeholder="পার্সোনাল (Send Money) / মার্চেন্ট"
                      />
                    </div>
                  </div>

                  <div className="form-grid-2">
                    <div className="field">
                      <label>রকেট নম্বর (ঐচ্ছিক)</label>
                      <input
                        className="input"
                        value={rocketNum}
                        onChange={(e) => setRocketNum(e.target.value)}
                        placeholder="019XX-XXXXXX"
                      />
                    </div>
                    <div className="field">
                      <label>সাপোর্ট / যোগাযোগ নম্বর</label>
                      <input
                        className="input"
                        value={supportPhone}
                        onChange={(e) => setSupportPhone(e.target.value)}
                      />
                    </div>
                  </div>

                  <div className="form-grid-2">
                    <div className="field">
                      <label>এককালীন রেজিস্ট্রেশন ফি (৳)</label>
                      <input
                        type="number"
                        min="0"
                        className="input"
                        value={regFeeSetting}
                        onChange={(e) => setRegFeeSetting(e.target.value)}
                      />
                    </div>
                    <div className="field">
                      <label>দোকান মালিকদের জন্য পেমেন্ট নির্দেশনা</label>
                      <input
                        className="input"
                        value={payInstr}
                        onChange={(e) => setPayInstr(e.target.value)}
                      />
                    </div>
                  </div>

                  <div>
                    <button type="submit" className="btn btn-primary" disabled={saving}>
                      {saving ? 'সংরক্ষণ হচ্ছে...' : 'পেমেন্ট নম্বর সংরক্ষণ করুন'}
                    </button>
                  </div>
                </div>
              </form>

              <div className="card card-pad">
                <h3 style={{ fontSize: 17, fontWeight: 700, marginBottom: 12 }}>
                  ৫-স্তরের প্যাকেজ তালিকা (ক্রেতা সংখ্যা অনুযায়ী)
                </h3>
                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(auto-fit, minmax(190px, 1fr))',
                    gap: 12,
                  }}
                >
                  {SAAS_PLANS.map((plan) => (
                    <div
                      key={plan.code}
                      className={`kpi-card ${plan.code === 'unlimited' ? 'accent' : ''}`}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <strong>{plan.nameBn}</strong>
                        <span className="pill pill-neutral">{toBnDigits(planCounts[plan.code])} দোকান</span>
                      </div>
                      <div style={{ fontSize: 24, fontWeight: 700 }}>
                        {plan.monthlyFee === 0 ? 'ফ্রি' : formatTaka(plan.monthlyFee)}
                        <span style={{ fontSize: 12, opacity: 0.8 }}> / মাস</span>
                      </div>
                      <div style={{ fontSize: 13 }}>{plan.rangeLabelBn}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: BILLING & PAYMENTS HISTORY */}
          {activeTab === 'payments' && (
            <div className="card" style={{ overflow: 'hidden' }}>
              <div
                style={{
                  padding: '16px 20px',
                  borderBottom: '1px solid var(--border)',
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 10,
                }}
              >
                <div>
                  <h3 style={{ fontSize: 16.5, fontWeight: 700 }}>আদায়কৃত বিলের ইতিহাস</h3>
                  <p style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                    সব দোকান থেকে প্রাপ্ত মাসিক চার্জ
                  </p>
                </div>
                <button
                  className="btn btn-outline btn-sm"
                  onClick={() =>
                    downloadCsv(
                      `mudi-saas-billing-${toISODateLocal(new Date())}.csv`,
                      ['তারিখ', 'দোকান', 'মালিক', 'প্যাকেজ', 'মাস', 'মাধ্যম', 'পরিমাণ (৳)', 'নোট'],
                      data.payments.map((p) => [
                        formatBnDateMedium(p.paidAt),
                        p.shopName || '',
                        p.ownerName || '',
                        getPlanByCode(p.planCode).nameBn,
                        p.billingMonth,
                        p.method,
                        p.amount,
                        p.note,
                      ])
                    )
                  }
                >
                  <Download size={14} />
                  CSV
                </button>
              </div>
              <div className="table-wrap">
                <table className="data-table mobile-cards">
                  <thead>
                    <tr>
                      <th>তারিখ</th>
                      <th>দোকান</th>
                      <th>প্যাকেজ</th>
                      <th>বিলিং মাস</th>
                      <th>মাধ্যম</th>
                      <th className="text-right">পরিমাণ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.payments.length === 0 ? (
                      <tr>
                        <td colSpan={6} style={{ textAlign: 'center', padding: 28, color: 'var(--text-muted)' }}>
                          এখনও কোনো সাবস্ক্রিপশন বিল আদায় হয়নি।
                        </td>
                      </tr>
                    ) : (
                      data.payments.map((p) => (
                        <tr key={p.id}>
                          <td data-label="তারিখ">{formatBnDateMedium(p.paidAt)}</td>
                          <td data-primary="true">
                            <strong>{p.shopName}</strong>
                            <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{p.ownerName}</div>
                          </td>
                          <td data-label="প্যাকেজ">
                            <span className="pill pill-brand">{getPlanByCode(p.planCode).nameBn}</span>
                          </td>
                          <td data-label="বিলিং মাস">{p.billingMonth}</td>
                          <td data-label="মাধ্যম">{p.method}</td>
                          <td data-label="পরিমাণ" className="text-right" style={{ fontWeight: 700, color: 'var(--green)' }}>
                            {formatTaka(p.amount)}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 5: OWASP SECURITY & AUDIT LOGS */}
          {activeTab === 'security' && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
              <div className="card card-pad">
                <h3 style={{ fontSize: 17, fontWeight: 700, marginBottom: 10 }}>
                  OWASP Top 10 সিকিউরিটি স্ট্যাটাস (সক্রিয় সুরক্ষা)
                </h3>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 10 }}>
                  {[
                    ['A01 Access Control', 'টেন্যান্ট shop_id আইসোলেশন + CSRF Origin চেক + সেশন রিভোকেশন'],
                    ['A02 Cryptography', 'bcrypt (cost 12) হ্যাশিং + HMAC-SHA256 HttpOnly Secure কুকি'],
                    ['A03 Injection & XSS', '১০০% Parameterized SQL + CSV ফর্মুলা ও অবতার MIME ভ্যালিডেশন'],
                    ['A05 Security Headers', 'CSP, HSTS, X-Frame-Options: DENY, nosniff, Permissions-Policy'],
                    ['A07 Auth & Brute-Force', 'লগইন রেট-লিমিটিং (৫ বার ভুলে ১৫ মিনিট লক) + token_version'],
                    ['A09 Security Logging', 'লগইন, পাসওয়ার্ড পরিবর্তন ও পেমেন্ট অ্যাপ্রুভাল অডিট লগ'],
                  ].map(([title, desc]) => (
                    <div
                      key={title}
                      style={{
                        background: 'var(--surface-subtle)',
                        border: '1px solid var(--border)',
                        borderRadius: 12,
                        padding: 12,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'var(--green)', fontWeight: 700, fontSize: 13.5 }}>
                        <CheckCircle2 size={15} />
                        {title}
                      </div>
                      <p style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 4 }}>{desc}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="card" style={{ overflow: 'hidden' }}>
                <div style={{ padding: '14px 18px', borderBottom: '1px solid var(--border)' }}>
                  <h3 style={{ fontSize: 16, fontWeight: 700 }}>সাম্প্রতিক সিকিউরিটি অডিট লগ</h3>
                </div>
                <div className="table-wrap">
                  <table className="data-table mobile-cards">
                    <thead>
                      <tr>
                        <th>সময়</th>
                        <th>ব্যবহারকারী</th>
                        <th>অ্যাকশন</th>
                        <th>বিবরণ</th>
                        <th>IP</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.auditLogs.length === 0 ? (
                        <tr>
                          <td colSpan={5} style={{ textAlign: 'center', padding: 24, color: 'var(--text-muted)' }}>
                            এখনও কোনো অডিট লগ নেই।
                          </td>
                        </tr>
                      ) : (
                        data.auditLogs.map((log) => (
                          <tr key={log.id}>
                            <td data-label="সময়">{formatBnDateMedium(log.createdAt)}</td>
                            <td data-primary="true">
                              <strong>{log.actorName}</strong>
                              <span style={{ fontSize: 11.5, color: 'var(--text-muted)', marginLeft: 6 }}>
                                ({log.actorRole})
                              </span>
                            </td>
                            <td data-label="অ্যাকশন">
                              <span
                                className={`pill ${
                                  log.action.includes('FAILED') || log.action.includes('RATE')
                                    ? 'pill-red'
                                    : 'pill-blue'
                                }`}
                              >
                                {log.action}
                              </span>
                            </td>
                            <td data-label="বিবরণ">{log.detail || '—'}</td>
                            <td data-label="IP">
                              <code style={{ fontSize: 12 }}>{log.ipAddress || '—'}</code>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>

      {/* Super Admin Mobile Bottom Navigation */}
      <nav className="mobile-bottom-nav" aria-label="অ্যাডমিন মোবাইল মেনু">
        <button
          className={`mobile-nav-btn ${activeTab === 'shops' ? 'active' : ''}`}
          onClick={() => setActiveTab('shops')}
        >
          <Store size={18} />
          <span>দোকান</span>
        </button>
        <button
          className={`mobile-nav-btn ${activeTab === 'registrations' ? 'active' : ''}`}
          onClick={() => setActiveTab('registrations')}
        >
          <UserPlus size={18} />
          <span>
            আবেদন
            {data.stats.pendingRegistrationsCount > 0
              ? ` (${toBnDigits(data.stats.pendingRegistrationsCount)})`
              : ''}
          </span>
        </button>
        <button
          className={`mobile-nav-btn ${activeTab === 'requests' ? 'active' : ''}`}
          onClick={() => setActiveTab('requests')}
        >
          <Banknote size={18} />
          <span>
            বিল
            {data.stats.pendingRequestsCount > 0
              ? ` (${toBnDigits(data.stats.pendingRequestsCount)})`
              : ''}
          </span>
        </button>
        <button
          className={`mobile-nav-btn ${activeTab === 'plans' ? 'active' : ''}`}
          onClick={() => setActiveTab('plans')}
        >
          <Layers size={18} />
          <span>প্যাকেজ</span>
        </button>
        <button
          className={`mobile-nav-btn ${activeTab === 'security' ? 'active' : ''}`}
          onClick={() => setActiveTab('security')}
        >
          <ShieldCheck size={18} />
          <span>সিকিউরিটি</span>
        </button>
      </nav>

      {/* CREATE NEW SHOP MODAL */}
      {createOpen && (
        <div className="modal-backdrop" onClick={() => setCreateOpen(false)}>
          <div className="modal-box wide" onClick={(e) => e.stopPropagation()} id="create-shop-modal">
            <div className="modal-head">
              <h3>নতুন দোকানের অ্যাকাউন্ট তৈরি করুন</h3>
              <button className="btn-icon" onClick={() => setCreateOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleCreateShop}>
              <div className="modal-body">
                <div className="form-grid-2">
                  <div className="field">
                    <label>দোকানের নাম *</label>
                    <input
                      id="new-shop-name"
                      className="input"
                      placeholder="যেমন: করিম স্টোর"
                      value={fShopName}
                      onChange={(e) => setFShopName(e.target.value)}
                      required
                    />
                  </div>
                  <div className="field">
                    <label>মালিকের নাম *</label>
                    <input
                      id="new-shop-owner"
                      className="input"
                      placeholder="যেমন: আব্দুল করিম"
                      value={fOwnerName}
                      onChange={(e) => setFOwnerName(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="form-grid-2">
                  <div className="field">
                    <label>মোবাইল নম্বর</label>
                    <input
                      className="input"
                      placeholder="017XX-XXXXXX"
                      value={fPhone}
                      onChange={(e) => setFPhone(e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label>ঠিকানা</label>
                    <input
                      className="input"
                      placeholder="বাজার / এলাকা"
                      value={fAddress}
                      onChange={(e) => setFAddress(e.target.value)}
                    />
                  </div>
                </div>

                <div className="form-grid-2">
                  <div className="field">
                    <label>লগইন ইউজারনেম (ইংরেজিতে) *</label>
                    <input
                      id="new-shop-username"
                      className="input"
                      placeholder="যেমন: karimstore"
                      value={fUsername}
                      onChange={(e) => setFUsername(e.target.value)}
                      required
                    />
                  </div>
                  <div className="field">
                    <label>লগইন পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর) *</label>
                    <input
                      id="new-shop-password"
                      type="text"
                      className="input"
                      placeholder="শক্তিশালী পাসওয়ার্ড দিন"
                      value={fPassword}
                      onChange={(e) => setFPassword(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="field">
                  <label>প্যাকেজ নির্বাচন করুন</label>
                  <select
                    className="select"
                    value={fPlanCode}
                    onChange={(e) => setFPlanCode(e.target.value as PlanCode)}
                  >
                    {SAAS_PLANS.map((p) => (
                      <option key={p.code} value={p.code}>
                        {p.nameBn} — {p.rangeLabelBn} (
                        {p.monthlyFee === 0 ? 'ফ্রি' : `${formatTaka(p.monthlyFee)}/মাস`})
                      </option>
                    ))}
                  </select>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5 }}>
                    <input
                      type="checkbox"
                      checked={fEnforceLimit}
                      onChange={(e) => setFEnforceLimit(e.target.checked)}
                    />
                    প্যাকেজ ক্রেতা-সীমা চালু রাখুন
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5 }}>
                    <input
                      type="checkbox"
                      checked={fSeedDemo}
                      onChange={(e) => setFSeedDemo(e.target.checked)}
                    />
                    নমুনা (ডেমো) ডেটা দিয়ে শুরু করুন
                  </label>
                </div>
              </div>

              <div className="modal-foot">
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => setCreateOpen(false)}
                >
                  বাতিল
                </button>
                <button
                  id="submit-create-shop-btn"
                  type="submit"
                  className="btn btn-primary"
                  disabled={saving}
                >
                  {saving ? 'তৈরি হচ্ছে...' : 'দোকান তৈরি করুন'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* EDIT SHOP MODAL */}
      {editShop && (
        <div className="modal-backdrop" onClick={() => setEditShop(null)}>
          <div className="modal-box wide" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <h3>দোকান ও প্যাকেজ কন্ট্রোল – {editShop.shopName}</h3>
              <button className="btn-icon" onClick={() => setEditShop(null)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSaveEdit}>
              <div className="modal-body">
                <div className="form-grid-2">
                  <div className="field">
                    <label>দোকানের নাম</label>
                    <input
                      className="input"
                      value={eShopName}
                      onChange={(e) => setEShopName(e.target.value)}
                      required
                    />
                  </div>
                  <div className="field">
                    <label>মালিকের নাম</label>
                    <input
                      className="input"
                      value={eOwnerName}
                      onChange={(e) => setEOwnerName(e.target.value)}
                      required
                    />
                  </div>
                </div>
                <div className="form-grid-2">
                  <div className="field">
                    <label>ফোন নম্বর</label>
                    <input
                      className="input"
                      value={ePhone}
                      onChange={(e) => setEPhone(e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label>ঠিকানা</label>
                    <input
                      className="input"
                      value={eAddress}
                      onChange={(e) => setEAddress(e.target.value)}
                    />
                  </div>
                </div>
                <div className="form-grid-2">
                  <div className="field">
                    <label>প্যাকেজ প্ল্যান</label>
                    <select
                      className="select"
                      value={ePlanCode}
                      onChange={(e) => setEPlanCode(e.target.value as PlanCode)}
                    >
                      {SAAS_PLANS.map((p) => (
                        <option key={p.code} value={p.code}>
                          {p.nameBn} — {p.rangeLabelBn} (
                          {p.monthlyFee === 0 ? 'ফ্রি' : `${formatTaka(p.monthlyFee)}/মাস`})
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="field">
                    <label>অ্যাকাউন্ট স্ট্যাটাস</label>
                    <select
                      className="select"
                      value={eStatus}
                      onChange={(e) => setEStatus(e.target.value as 'active' | 'suspended')}
                    >
                      <option value="active">সক্রিয়</option>
                      <option value="suspended">স্থগিত</option>
                    </select>
                  </div>
                </div>
                <div className="form-grid-2">
                  <div className="field">
                    <label>বিলিং স্ট্যাটাস</label>
                    <select
                      className="select"
                      value={eBillingStatus}
                      onChange={(e) =>
                        setEBillingStatus(e.target.value as 'free' | 'paid' | 'due')
                      }
                    >
                      <option value="free">ফ্রি</option>
                      <option value="paid">পরিশোধিত</option>
                      <option value="due">বিল বাকি</option>
                    </select>
                  </div>
                  <div className="field">
                    <label>পরবর্তী বিল তারিখ</label>
                    <input
                      type="date"
                      className="input"
                      value={eNextBilling}
                      onChange={(e) => setENextBilling(e.target.value)}
                    />
                  </div>
                </div>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5 }}>
                  <input
                    type="checkbox"
                    checked={eEnforceLimit}
                    onChange={(e) => setEEnforceLimit(e.target.checked)}
                  />
                  প্যাকেজ ক্রেতা-সীমা চালু রাখুন
                </label>
                <div className="field">
                  <label>নতুন পাসওয়ার্ড রিসেট (কমপক্ষে ৬ অক্ষর, ঐচ্ছিক)</label>
                  <input
                    type="text"
                    className="input"
                    placeholder="না বদলাতে চাইলে খালি রাখুন"
                    value={eNewPassword}
                    onChange={(e) => setENewPassword(e.target.value)}
                  />
                </div>
              </div>
              <div className="modal-foot">
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => setEditShop(null)}
                >
                  বাতিল
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'সংরক্ষণ হচ্ছে...' : 'সংরক্ষণ করুন'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MANUAL SUBSCRIPTION PAYMENT MODAL */}
      {payShop && (
        <div className="modal-backdrop" onClick={() => setPayShop(null)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <h3>মাসিক বিল আদায় – {payShop.shopName}</h3>
              <button className="btn-icon" onClick={() => setPayShop(null)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleRecordPayment}>
              <div className="modal-body">
                <div className="field">
                  <label>প্যাকেজ</label>
                  <select
                    className="select"
                    value={pPlanCode}
                    onChange={(e) => {
                      const code = e.target.value as PlanCode;
                      setPPlanCode(code);
                      setPAmount(String(getPlanByCode(code).monthlyFee));
                    }}
                  >
                    {SAAS_PLANS.map((p) => (
                      <option key={p.code} value={p.code}>
                        {p.nameBn} ({p.rangeLabelBn}) — {formatTaka(p.monthlyFee)}/মাস
                      </option>
                    ))}
                  </select>
                </div>
                <div className="form-grid-2">
                  <div className="field">
                    <label>টাকার পরিমাণ (৳)</label>
                    <input
                      type="number"
                      min="0"
                      className="input"
                      value={pAmount}
                      onChange={(e) => setPAmount(e.target.value)}
                      required
                    />
                  </div>
                  <div className="field">
                    <label>মাধ্যম</label>
                    <select
                      className="select"
                      value={pMethod}
                      onChange={(e) => setPMethod(e.target.value)}
                    >
                      <option value="বিকাশ">বিকাশ</option>
                      <option value="নগদ">নগদ</option>
                      <option value="রকেট">রকেট</option>
                      <option value="নগদ ক্যাশ">নগদ ক্যাশ</option>
                      <option value="ব্যাংক">ব্যাংক</option>
                    </select>
                  </div>
                </div>
                <div className="form-grid-2">
                  <div className="field">
                    <label>বিলিং মাস</label>
                    <input
                      type="month"
                      className="input"
                      value={pMonth}
                      onChange={(e) => setPMonth(e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label>পরবর্তী নবায়নের তারিখ</label>
                    <input
                      type="date"
                      className="input"
                      value={pNextDate}
                      onChange={(e) => setPNextDate(e.target.value)}
                    />
                  </div>
                </div>
                <div className="field">
                  <label>নোট / TrxID</label>
                  <input
                    className="input"
                    value={pNote}
                    onChange={(e) => setPNote(e.target.value)}
                  />
                </div>
              </div>
              <div className="modal-foot">
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => setPayShop(null)}
                >
                  বাতিল
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'সংরক্ষণ হচ্ছে...' : 'বিল আদায় নিশ্চিত করুন'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ADMIN PASSWORD MODAL */}
      {passModalOpen && (
        <div className="modal-backdrop" onClick={() => setPassModalOpen(false)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <h3>সুপার অ্যাডমিন পাসওয়ার্ড পরিবর্তন</h3>
              <button className="btn-icon" onClick={() => setPassModalOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleChangeAdminPassword}>
              <div className="modal-body">
                <div className="field">
                  <label>বর্তমান পাসওয়ার্ড</label>
                  <input
                    type="password"
                    className="input"
                    value={curPass}
                    onChange={(e) => setCurPass(e.target.value)}
                    required
                  />
                </div>
                <div className="field">
                  <label>নতুন পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)</label>
                  <input
                    type="password"
                    className="input"
                    value={newPass}
                    onChange={(e) => setNewPass(e.target.value)}
                    required
                  />
                </div>
              </div>
              <div className="modal-foot">
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => setPassModalOpen(false)}
                >
                  বাতিল
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'আপডেট হচ্ছে...' : 'পাসওয়ার্ড বদলান'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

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
