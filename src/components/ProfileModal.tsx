'use client';

import React, { useState } from 'react';
import {
  Camera,
  Check,
  Copy,
  CreditCard,
  KeyRound,
  Layers,
  Send,
  User,
  X,
} from 'lucide-react';
import type {
  PaymentRequest,
  PlatformPaymentSettings,
  ShopProfile,
  SubscriptionPayment,
} from '@/lib/types';
import { getPlanByCode, SAAS_PLANS, type PlanCode } from '@/lib/plans';
import { formatBnDateMedium, formatTaka, getInitialsBn, toBnDigits } from '@/lib/format';

interface ProfileModalProps {
  profile: ShopProfile;
  payments: SubscriptionPayment[];
  platformSettings: PlatformPaymentSettings;
  paymentRequests: PaymentRequest[];
  initialTab?: 'profile' | 'password' | 'plan';
  onClose: () => void;
  onUpdated: (msg: string) => void;
}

export default function ProfileModal({
  profile,
  payments,
  platformSettings,
  paymentRequests,
  initialTab = 'profile',
  onClose,
  onUpdated,
}: ProfileModalProps) {
  const [tab, setTab] = useState<'profile' | 'password' | 'plan'>(initialTab);
  const [ownerName, setOwnerName] = useState(profile.ownerName);
  const [shopName, setShopName] = useState(profile.shopName);
  const [shopPhone, setShopPhone] = useState(profile.shopPhone);
  const [shopAddress, setShopAddress] = useState(profile.shopAddress);
  const [avatarUrl, setAvatarUrl] = useState(profile.avatarUrl);

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Self-service bill payment form
  const defaultPaidPlan: PlanCode =
    profile.effectivePlanCode === 'free' ? 'starter' : profile.effectivePlanCode;
  const [payPlan, setPayPlan] = useState<PlanCode>(defaultPaidPlan);
  const [payMethod, setPayMethod] = useState<'বিকাশ' | 'নগদ' | 'রকেট'>('বিকাশ');
  const [payMonth, setPayMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [senderPhone, setSenderPhone] = useState(profile.shopPhone || '');
  const [trxId, setTrxId] = useState('');
  const [payNote, setPayNote] = useState('');
  const [copiedNum, setCopiedNum] = useState<string | null>(null);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const selectedPlanObj = getPlanByCode(payPlan);

  function copyNumber(num: string) {
    navigator.clipboard.writeText(num);
    setCopiedNum(num);
    setTimeout(() => setCopiedNum(null), 1600);
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 400_000) {
      setError('ছবি ৪০০ কেবি-এর মধ্যে হতে হবে।');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setAvatarUrl(reader.result);
        setError('');
      }
    };
    reader.readAsDataURL(file);
  }

  async function saveProfile(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const res = await fetch('/api/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ownerName, shopName, shopPhone, shopAddress, avatarUrl }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'আপডেট করা যায়নি।');
      } else {
        onUpdated('প্রোফাইল ও দোকানের তথ্য আপডেট হয়েছে।');
      }
    } finally {
      setSaving(false);
    }
  }

  async function savePassword(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    if (newPassword.length < 6) {
      setError('নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('নতুন পাসওয়ার্ড দুটি মেলেনি।');
      return;
    }
    setSaving(true);
    try {
      const res = await fetch('/api/profile', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'change_password',
          currentPassword,
          newPassword,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'পাসওয়ার্ড পরিবর্তন করা যায়নি।');
      } else {
        onUpdated('পাসওয়ার্ড সফলভাবে পরিবর্তন হয়েছে (পুরোনো সেশন বাতিল হয়েছে)।');
      }
    } finally {
      setSaving(false);
    }
  }

  async function submitBillPayment(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const res = await fetch('/api/billing/requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          planCode: payPlan,
          amount: selectedPlanObj.monthlyFee,
          billingMonth: payMonth,
          method: payMethod,
          senderPhone,
          trxId,
          note: payNote,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'পেমেন্ট রিকোয়েস্ট জমা দেওয়া যায়নি।');
      } else {
        setTrxId('');
        setPayNote('');
        onUpdated('পেমেন্ট তথ্য জমা হয়েছে! অ্যাডমিন যাচাই করে প্যাকেজ চালু করবেন।');
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-box wide" onClick={(e) => e.stopPropagation()} id="profile-billing-modal">
        <div className="modal-head">
          <h3>প্রোফাইল, প্যাকেজ ও বিল পেমেন্ট</h3>
          <button className="btn-icon" onClick={onClose} aria-label="বন্ধ করুন">
            <X size={18} />
          </button>
        </div>

        <div style={{ padding: '12px 16px 0' }}>
          <div className="segmented" style={{ width: '100%' }}>
            <button
              type="button"
              style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5 }}
              className={`seg-btn ${tab === 'profile' ? 'active' : ''}`}
              onClick={() => {
                setTab('profile');
                setError('');
              }}
            >
              <User size={15} />
              তথ্য
            </button>
            <button
              id="profile-plan-tab-btn"
              type="button"
              style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5 }}
              className={`seg-btn ${tab === 'plan' ? 'active' : ''}`}
              onClick={() => {
                setTab('plan');
                setError('');
              }}
            >
              <Layers size={15} />
              প্যাকেজ ও বিল
            </button>
            <button
              type="button"
              style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 5 }}
              className={`seg-btn ${tab === 'password' ? 'active' : ''}`}
              onClick={() => {
                setTab('password');
                setError('');
              }}
            >
              <KeyRound size={15} />
              পাসওয়ার্ড
            </button>
          </div>
        </div>

        {tab === 'profile' && (
          <form onSubmit={saveProfile}>
            <div className="modal-body">
              <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
                <div className="avatar-circle" style={{ width: 60, height: 60, fontSize: 20 }}>
                  {avatarUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={avatarUrl} alt={ownerName} />
                  ) : (
                    getInitialsBn(ownerName)
                  )}
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  <label className="btn btn-outline btn-sm" style={{ cursor: 'pointer' }}>
                    <Camera size={15} />
                    ছবি পরিবর্তন করুন
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      onChange={handleFileChange}
                      style={{ display: 'none' }}
                    />
                  </label>
                  {avatarUrl && (
                    <button
                      type="button"
                      style={{ fontSize: 12, color: 'var(--red)', textAlign: 'left' }}
                      onClick={() => setAvatarUrl('')}
                    >
                      ছবি মুছে ফেলুন
                    </button>
                  )}
                </div>
              </div>

              <div className="form-grid-2">
                <div className="field">
                  <label>মালিকের নাম</label>
                  <input
                    className="input"
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                    required
                  />
                </div>
                <div className="field">
                  <label>দোকানের নাম</label>
                  <input
                    className="input"
                    value={shopName}
                    onChange={(e) => setShopName(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="form-grid-2">
                <div className="field">
                  <label>দোকানের ফোন নম্বর</label>
                  <input
                    className="input"
                    value={shopPhone}
                    onChange={(e) => setShopPhone(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label>দোকানের ঠিকানা</label>
                  <input
                    className="input"
                    value={shopAddress}
                    onChange={(e) => setShopAddress(e.target.value)}
                  />
                </div>
              </div>

              {error && <div style={{ color: 'var(--red)', fontSize: 13 }}>{error}</div>}
            </div>
            <div className="modal-foot">
              <button type="button" className="btn btn-outline" onClick={onClose}>
                বাতিল
              </button>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'সংরক্ষণ হচ্ছে...' : 'সংরক্ষণ করুন'}
              </button>
            </div>
          </form>
        )}

        {tab === 'plan' && (
          <div className="modal-body">
            {/* Current Plan Summary */}
            <div
              style={{
                background: 'var(--brand-soft)',
                border: '1px solid var(--brand-border)',
                borderRadius: 14,
                padding: 14,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 10,
              }}
            >
              <div>
                <div style={{ fontSize: 12, color: 'var(--text-secondary)' }}>আপনার বর্তমান প্যাকেজ</div>
                <strong style={{ fontSize: 18 }}>
                  {profile.effectivePlanName} ·{' '}
                  {profile.effectiveMonthlyFee === 0
                    ? 'ফ্রি'
                    : `${formatTaka(profile.effectiveMonthlyFee)}/মাস`}
                </strong>
                <div style={{ fontSize: 12.5, color: 'var(--text-secondary)', marginTop: 2 }}>
                  ক্রেতা: <strong>{toBnDigits(profile.customerCount)}</strong>
                  {profile.maxCustomers
                    ? ` / ${toBnDigits(profile.maxCustomers)} জন`
                    : ' জন (আনলিমিটেড)'}
                </div>
              </div>
              <span
                className={`pill ${
                  profile.billingStatus === 'free'
                    ? 'pill-green'
                    : profile.billingStatus === 'paid'
                      ? 'pill-blue'
                      : 'pill-amber'
                }`}
              >
                {profile.billingStatus === 'free'
                  ? 'ফ্রি প্ল্যান'
                  : profile.billingStatus === 'paid'
                    ? 'বিল পরিশোধিত'
                    : 'বিল বকেয়া'}
              </span>
            </div>

            {/* Payment Receiving Numbers (bKash / Nagad / Rocket) */}
            <div
              style={{
                background: 'var(--surface-subtle)',
                border: '1px solid var(--border)',
                borderRadius: 14,
                padding: 14,
                display: 'flex',
                flexDirection: 'column',
                gap: 10,
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 7, fontWeight: 700, fontSize: 14.5 }}>
                <CreditCard size={16} style={{ color: 'var(--brand)' }} />
                মাসিক বিল পরিশোধের নম্বর (বিকাশ / নগদ / রকেট)
              </div>
              <p style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                {platformSettings.paymentInstruction}
              </p>

              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: 8 }}>
                {platformSettings.bkashNumber && (
                  <div
                    style={{
                      background: 'var(--surface)',
                      border: '1px solid var(--border)',
                      borderRadius: 10,
                      padding: '9px 12px',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 6,
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 11.5, fontWeight: 700, color: '#e2136e' }}>
                        বিকাশ · {platformSettings.bkashType}
                      </div>
                      <strong style={{ fontSize: 14 }}>{platformSettings.bkashNumber}</strong>
                    </div>
                    <button
                      type="button"
                      className="btn-icon"
                      title="নম্বর কপি করুন"
                      onClick={() => copyNumber(platformSettings.bkashNumber)}
                    >
                      {copiedNum === platformSettings.bkashNumber ? <Check size={14} /> : <Copy size={14} />}
                    </button>
                  </div>
                )}

                {platformSettings.nagadNumber && (
                  <div
                    style={{
                      background: 'var(--surface)',
                      border: '1px solid var(--border)',
                      borderRadius: 10,
                      padding: '9px 12px',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 6,
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 11.5, fontWeight: 700, color: '#ea580c' }}>
                        নগদ · {platformSettings.nagadType}
                      </div>
                      <strong style={{ fontSize: 14 }}>{platformSettings.nagadNumber}</strong>
                    </div>
                    <button
                      type="button"
                      className="btn-icon"
                      title="নম্বর কপি করুন"
                      onClick={() => copyNumber(platformSettings.nagadNumber)}
                    >
                      {copiedNum === platformSettings.nagadNumber ? <Check size={14} /> : <Copy size={14} />}
                    </button>
                  </div>
                )}

                {platformSettings.rocketNumber && (
                  <div
                    style={{
                      background: 'var(--surface)',
                      border: '1px solid var(--border)',
                      borderRadius: 10,
                      padding: '9px 12px',
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      gap: 6,
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 11.5, fontWeight: 700, color: '#7c3aed' }}>রকেট</div>
                      <strong style={{ fontSize: 14 }}>{platformSettings.rocketNumber}</strong>
                    </div>
                    <button
                      type="button"
                      className="btn-icon"
                      title="নম্বর কপি করুন"
                      onClick={() => copyNumber(platformSettings.rocketNumber)}
                    >
                      {copiedNum === platformSettings.rocketNumber ? <Check size={14} /> : <Copy size={14} />}
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Submit TrxID Form */}
            <form
              onSubmit={submitBillPayment}
              style={{
                border: '1px solid var(--border)',
                borderRadius: 14,
                padding: 14,
                display: 'flex',
                flexDirection: 'column',
                gap: 12,
              }}
            >
              <strong style={{ fontSize: 14.5 }}>টাকা পাঠিয়ে TrxID জমা দিন (আপগ্রেড / বিল পরিশোধ)</strong>
              <div className="form-grid-2">
                <div className="field">
                  <label>প্যাকেজ বেছে নিন</label>
                  <select
                    id="bill-plan-select"
                    className="select"
                    value={payPlan}
                    onChange={(e) => setPayPlan(e.target.value as PlanCode)}
                  >
                    {SAAS_PLANS.filter((p) => p.monthlyFee > 0).map((p) => (
                      <option key={p.code} value={p.code}>
                        {p.nameBn} ({p.rangeLabelBn}) — {formatTaka(p.monthlyFee)}/মাস
                      </option>
                    ))}
                  </select>
                </div>
                <div className="field">
                  <label>পেমেন্ট মাধ্যম</label>
                  <select
                    className="select"
                    value={payMethod}
                    onChange={(e) => setPayMethod(e.target.value as 'বিকাশ' | 'নগদ' | 'রকেট')}
                  >
                    <option value="বিকাশ">বিকাশ</option>
                    <option value="নগদ">নগদ</option>
                    <option value="রকেট">রকেট</option>
                  </select>
                </div>
              </div>

              <div className="form-grid-2">
                <div className="field">
                  <label>যে নম্বর থেকে পাঠিয়েছেন *</label>
                  <input
                    id="bill-sender-phone"
                    type="tel"
                    className="input"
                    placeholder="017XX-XXXXXX"
                    value={senderPhone}
                    onChange={(e) => setSenderPhone(e.target.value)}
                    required
                  />
                </div>
                <div className="field">
                  <label>ট্রানজেকশন আইডি (TrxID) *</label>
                  <input
                    id="bill-trx-id"
                    className="input"
                    placeholder="যেমন: BGH8K29LPQ"
                    value={trxId}
                    onChange={(e) => setTrxId(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="form-grid-2">
                <div className="field">
                  <label>কোন মাসের বিল</label>
                  <input
                    type="month"
                    className="input"
                    value={payMonth}
                    onChange={(e) => setPayMonth(e.target.value)}
                  />
                </div>
                <div className="field">
                  <label>নোট (ঐচ্ছিক)</label>
                  <input
                    className="input"
                    placeholder="অতিরিক্ত তথ্য"
                    value={payNote}
                    onChange={(e) => setPayNote(e.target.value)}
                  />
                </div>
              </div>

              {error && <div style={{ color: 'var(--red)', fontSize: 13 }}>{error}</div>}

              <button
                id="submit-bill-payment-btn"
                type="submit"
                className="btn btn-primary"
                disabled={saving}
              >
                <Send size={15} />
                {saving
                  ? 'জমা হচ্ছে...'
                  : `${formatTaka(selectedPlanObj.monthlyFee)} বিল পেমেন্ট জমা দিন`}
              </button>
            </form>

            {/* Pending / Recent Requests */}
            {paymentRequests.length > 0 && (
              <div>
                <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 6 }}>
                  আপনার জমা দেওয়া পেমেন্ট রিকোয়েস্ট
                </div>
                {paymentRequests.slice(0, 5).map((r) => (
                  <div
                    key={r.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      flexWrap: 'wrap',
                      gap: 8,
                      fontSize: 13,
                      padding: '8px 10px',
                      borderRadius: 10,
                      background: 'var(--surface-subtle)',
                      border: '1px solid var(--border)',
                      marginBottom: 6,
                    }}
                  >
                    <div>
                      <strong>{getPlanByCode(r.planCode).nameBn}</strong> · {formatTaka(r.amount)} ({r.method})
                      <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                        TrxID: <code>{r.trxId}</code> · {formatBnDateMedium(r.createdAt)}
                        {r.adminNote ? ` · ${r.adminNote}` : ''}
                      </div>
                    </div>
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
                          : 'যাচাই চলছে'}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {/* Approved Payment Receipts */}
            {payments.length > 0 && (
              <div>
                <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-secondary)', marginBottom: 6 }}>
                  পরিশোধিত বিলের রসিদ
                </div>
                {payments.slice(0, 5).map((pay) => (
                  <div
                    key={pay.id}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontSize: 13,
                      padding: '6px 0',
                      borderBottom: '1px solid var(--border)',
                    }}
                  >
                    <span>
                      {formatBnDateMedium(pay.paidAt)} · {pay.billingMonth} ({pay.method})
                    </span>
                    <strong style={{ color: 'var(--green)' }}>{formatTaka(pay.amount)}</strong>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {tab === 'password' && (
          <form onSubmit={savePassword}>
            <div className="modal-body">
              {!profile.isImpersonating && (
                <div className="field">
                  <label>বর্তমান পাসওয়ার্ড</label>
                  <input
                    type="password"
                    className="input"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    required
                  />
                </div>
              )}
              <div className="field">
                <label>নতুন পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)</label>
                <input
                  type="password"
                  className="input"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  required
                />
              </div>
              <div className="field">
                <label>নতুন পাসওয়ার্ড আবার লিখুন</label>
                <input
                  type="password"
                  className="input"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                />
              </div>
              {error && <div style={{ color: 'var(--red)', fontSize: 13 }}>{error}</div>}
            </div>
            <div className="modal-foot">
              <button type="button" className="btn btn-outline" onClick={onClose}>
                বাতিল
              </button>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'পরিবর্তন হচ্ছে...' : 'পাসওয়ার্ড আপডেট করুন'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
