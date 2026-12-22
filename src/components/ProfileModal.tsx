'use client';

import React, { useState } from 'react';
import { Camera, KeyRound, Layers, User, X } from 'lucide-react';
import type { ShopProfile, SubscriptionPayment } from '@/lib/types';
import { SAAS_PLANS } from '@/lib/plans';
import { formatBnDateMedium, formatTaka, getInitialsBn, toBnDigits } from '@/lib/format';

interface ProfileModalProps {
  profile: ShopProfile;
  payments: SubscriptionPayment[];
  initialTab?: 'profile' | 'password' | 'plan';
  onClose: () => void;
  onUpdated: (msg: string) => void;
}

export default function ProfileModal({
  profile,
  payments,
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

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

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
        onUpdated('পাসওয়ার্ড সফলভাবে পরিবর্তন হয়েছে।');
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-box wide" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h3>প্রোফাইল, প্যাকেজ ও নিরাপত্তা</h3>
          <button className="btn-icon" onClick={onClose} aria-label="বন্ধ করুন">
            <X size={18} />
          </button>
        </div>

        <div style={{ padding: '14px 22px 0' }}>
          <div className="segmented" style={{ width: '100%' }}>
            <button
              type="button"
              style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
              className={`seg-btn ${tab === 'profile' ? 'active' : ''}`}
              onClick={() => {
                setTab('profile');
                setError('');
              }}
            >
              <User size={15} />
              দোকান ও তথ্য
            </button>
            <button
              type="button"
              style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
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
              style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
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
                <div className="avatar-circle" style={{ width: 64, height: 64, fontSize: 22 }}>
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
                      accept="image/*"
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
            <div
              style={{
                background: 'var(--brand-soft)',
                border: '1px solid var(--brand-border)',
                borderRadius: 14,
                padding: 16,
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: 12,
              }}
            >
              <div>
                <div style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>আপনার বর্তমান প্যাকেজ</div>
                <strong style={{ fontSize: 20 }}>
                  {profile.effectivePlanName} ·{' '}
                  {profile.effectiveMonthlyFee === 0
                    ? 'ফ্রি'
                    : `${formatTaka(profile.effectiveMonthlyFee)}/মাস`}
                </strong>
                <div style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 2 }}>
                  বর্তমান ক্রেতা: <strong>{toBnDigits(profile.customerCount)}</strong>
                  {profile.maxCustomers ? ` / ${toBnDigits(profile.maxCustomers)} জন` : ' জন (আনলিমিটেড)'}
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

            <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-secondary)' }}>
              সকল প্যাকেজ ও মাসিক চার্জ
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {SAAS_PLANS.map((p) => {
                const isCurrent = p.code === profile.effectivePlanCode;
                return (
                  <div
                    key={p.code}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '10px 14px',
                      borderRadius: 10,
                      border: `1px solid ${isCurrent ? 'var(--brand)' : 'var(--border)'}`,
                      background: isCurrent ? 'var(--brand-soft)' : 'var(--surface-subtle)',
                    }}
                  >
                    <div>
                      <strong>{p.nameBn}</strong>
                      <span style={{ fontSize: 12.5, color: 'var(--text-muted)', marginLeft: 8 }}>
                        ({p.rangeLabelBn})
                      </span>
                    </div>
                    <strong>
                      {p.monthlyFee === 0 ? 'ফ্রি' : `${formatTaka(p.monthlyFee)}/মাস`}
                    </strong>
                  </div>
                );
              })}
            </div>

            {payments.length > 0 && (
              <div>
                <div
                  style={{
                    fontSize: 13,
                    fontWeight: 700,
                    color: 'var(--text-secondary)',
                    marginBottom: 6,
                  }}
                >
                  আপনার বিল পরিশোধের ইতিহাস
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
                <label>নতুন পাসওয়ার্ড</label>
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
