'use client';

import React, { useMemo, useState } from 'react';
import {
  CalendarClock,
  Check,
  Copy,
  History,
  MessageCircle,
  MessageSquare,
  Send,
  X,
} from 'lucide-react';
import type { Customer, DueReminder, ShopProfile } from '@/lib/types';
import {
  buildDueReminderMessage,
  formatBnDateFull,
  formatBnDateMedium,
  formatTaka,
  getNextMonday,
  normalizeBdPhone,
  toISODateLocal,
} from '@/lib/format';

interface DueReminderModalProps {
  customer: Customer;
  profile: ShopProfile;
  reminders: DueReminder[];
  onClose: () => void;
  onSaved: (toastMsg: string) => void;
}

export default function DueReminderModal({
  customer,
  profile,
  reminders,
  onClose,
  onSaved,
}: DueReminderModalProps) {
  const nextMondayISO = useMemo(() => toISODateLocal(getNextMonday()), []);
  const todayISO = useMemo(() => toISODateLocal(new Date()), []);
  const tomorrowISO = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return toISODateLocal(d);
  }, []);

  const [template, setTemplate] = useState<'monday' | 'polite' | 'urgent'>('monday');
  const [targetDate, setTargetDate] = useState(nextMondayISO);
  const [phone, setPhone] = useState(customer.phone || '');
  const [message, setMessage] = useState(() =>
    buildDueReminderMessage({
      customerName: customer.name,
      shopName: profile.shopName,
      dueAmount: customer.currentDue,
      targetDate: nextMondayISO,
      template: 'monday',
      shopPhone: profile.shopPhone,
    })
  );
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);

  const customerHistory = useMemo(
    () => reminders.filter((r) => r.customerId === customer.id).slice(0, 5),
    [reminders, customer.id]
  );

  function applyPreset(nextTpl: 'monday' | 'polite' | 'urgent', nextDate: string) {
    setTemplate(nextTpl);
    setTargetDate(nextDate);
    setMessage(
      buildDueReminderMessage({
        customerName: customer.name,
        shopName: profile.shopName,
        dueAmount: customer.currentDue,
        targetDate: nextDate,
        template: nextTpl,
        shopPhone: profile.shopPhone,
      })
    );
  }

  async function logReminder(channel: 'whatsapp' | 'sms' | 'copy' | 'scheduled') {
    setSaving(true);
    try {
      await fetch('/api/reminders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerId: customer.id,
          channel,
          phone,
          dueAmount: customer.currentDue,
          message,
          remindFromDate: targetDate || null,
        }),
      });
    } finally {
      setSaving(false);
    }
  }

  async function handleWhatsApp() {
    const normalized = normalizeBdPhone(phone);
    if (!normalized) {
      alert('সঠিক মোবাইল নম্বর দিন।');
      return;
    }
    const url = `https://wa.me/${normalized}?text=${encodeURIComponent(message)}`;
    window.open(url, '_blank', 'noopener,noreferrer');
    await logReminder('whatsapp');
    onSaved(`${customer.name}-কে WhatsApp-এ বকেয়া মেসেজ পাঠানো হয়েছে।`);
  }

  async function handleSms() {
    const normalized = normalizeBdPhone(phone);
    if (!normalized) {
      alert('সঠিক মোবাইল নম্বর দিন।');
      return;
    }
    const smsUrl = `sms:+${normalized}?body=${encodeURIComponent(message)}`;
    window.location.href = smsUrl;
    await logReminder('sms');
    onSaved(`${customer.name}-এর জন্য SMS মেসেজ প্রস্তুত করা হয়েছে।`);
  }

  async function handleCopy() {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
      await logReminder('copy');
      onSaved('বকেয়া মেসেজ কপি ও লগ করা হয়েছে।');
    } catch {
      alert('কপি করতে সমস্যা হয়েছে।');
    }
  }

  async function handleSchedule() {
    await logReminder('scheduled');
    onSaved(
      `${customer.name}-এর জন্য ${formatBnDateFull(targetDate)} থেকে রিমাইন্ডার শিডিউল করা হয়েছে।`
    );
    onClose();
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-box wide" onClick={(e) => e.stopPropagation()} id="due-reminder-modal">
        <div className="modal-head">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div
              style={{
                width: 36,
                height: 36,
                borderRadius: 10,
                background: 'var(--green-soft)',
                color: 'var(--green)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <MessageCircle size={19} />
            </div>
            <div>
              <h3>ক্রেতাকে বকেয়া মেসেজ পাঠান</h3>
              <p style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                {customer.name} · মোট বকেয়া{' '}
                <strong style={{ color: 'var(--amber)' }}>{formatTaka(customer.currentDue)}</strong>
              </p>
            </div>
          </div>
          <button className="btn-icon" onClick={onClose} aria-label="বন্ধ করুন">
            <X size={18} />
          </button>
        </div>

        <div className="modal-body">
          {/* Quick Date Selector including আগামী সোমবার */}
          <div className="form-grid-2">
            <div className="field">
              <label>ক্রেতার মোবাইল নম্বর</label>
              <input
                type="tel"
                className="input"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="017XX-XXXXXX"
              />
            </div>

            <div className="field">
              <label>পরিশোধ / রিমাইন্ডারের তারিখ</label>
              <input
                type="date"
                className="input"
                value={targetDate}
                onChange={(e) => applyPreset(template, e.target.value)}
              />
            </div>
          </div>

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
            <span style={{ fontSize: 12.5, color: 'var(--text-muted)', fontWeight: 600 }}>
              দ্রুত তারিখ:
            </span>
            <button
              type="button"
              className={`btn btn-xs ${targetDate === nextMondayISO ? 'btn-primary' : 'btn-outline'}`}
              onClick={() => applyPreset('monday', nextMondayISO)}
            >
              আগামী সোমবার ({formatBnDateMedium(nextMondayISO)})
            </button>
            <button
              type="button"
              className={`btn btn-xs ${targetDate === todayISO ? 'btn-primary' : 'btn-outline'}`}
              onClick={() => applyPreset(template, todayISO)}
            >
              আজ
            </button>
            <button
              type="button"
              className={`btn btn-xs ${targetDate === tomorrowISO ? 'btn-primary' : 'btn-outline'}`}
              onClick={() => applyPreset(template, tomorrowISO)}
            >
              আগামীকাল
            </button>
          </div>

          {/* Message Tone Templates */}
          <div className="field">
            <label>মেসেজের ধরন বেছে নিন</label>
            <div className="segmented" style={{ width: 'fit-content', flexWrap: 'wrap' }}>
              <button
                type="button"
                className={`seg-btn ${template === 'monday' ? 'active' : ''}`}
                onClick={() => applyPreset('monday', targetDate)}
              >
                আগামী সোমবার থেকে রিমাইন্ডার
              </button>
              <button
                type="button"
                className={`seg-btn ${template === 'polite' ? 'active' : ''}`}
                onClick={() => applyPreset('polite', targetDate)}
              >
                ভদ্র ও স্বাভাবিক
              </button>
              <button
                type="button"
                className={`seg-btn ${template === 'urgent' ? 'active' : ''}`}
                onClick={() => applyPreset('urgent', targetDate)}
              >
                জরুরি তাগাদা
              </button>
            </div>
          </div>

          {/* Editable Message */}
          <div className="field">
            <label>মেসেজ প্রিভিউ (ইচ্ছেমতো সম্পাদনা করুন)</label>
            <textarea
              id="due-reminder-textarea"
              className="textarea"
              rows={5}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
            />
          </div>

          {/* Action Delivery Buttons */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            <button
              id="send-whatsapp-btn"
              type="button"
              className="btn btn-whatsapp"
              style={{ flex: '1 1 160px' }}
              disabled={saving}
              onClick={handleWhatsApp}
            >
              <Send size={16} />
              WhatsApp-এ পাঠান
            </button>
            <button
              id="send-sms-btn"
              type="button"
              className="btn btn-sms"
              style={{ flex: '1 1 140px' }}
              disabled={saving}
              onClick={handleSms}
            >
              <MessageSquare size={16} />
              SMS পাঠান
            </button>
            <button
              id="copy-reminder-btn"
              type="button"
              className="btn btn-outline"
              disabled={saving}
              onClick={handleCopy}
            >
              {copied ? <Check size={16} /> : <Copy size={16} />}
              {copied ? 'কপি হয়েছে' : 'কপি করুন'}
            </button>
            <button
              id="schedule-reminder-btn"
              type="button"
              className="btn btn-secondary"
              disabled={saving}
              onClick={handleSchedule}
            >
              <CalendarClock size={16} />
              রিমাইন্ডার সেভ রাখুন
            </button>
          </div>

          {/* Reminder History */}
          {customerHistory.length > 0 && (
            <div
              style={{
                borderTop: '1px solid var(--border)',
                paddingTop: 14,
                marginTop: 4,
              }}
            >
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  fontSize: 13,
                  fontWeight: 700,
                  color: 'var(--text-secondary)',
                  marginBottom: 8,
                }}
              >
                <History size={15} />
                পাঠানো / শিডিউল করা মেসেজের ইতিহাস
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {customerHistory.map((h) => (
                  <div
                    key={h.id}
                    style={{
                      background: 'var(--surface-subtle)',
                      border: '1px solid var(--border)',
                      borderRadius: 10,
                      padding: '9px 12px',
                      fontSize: 12.5,
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        marginBottom: 4,
                      }}
                    >
                      <span
                        className={`pill ${
                          h.channel === 'whatsapp'
                            ? 'pill-green'
                            : h.channel === 'sms'
                              ? 'pill-blue'
                              : h.channel === 'scheduled'
                                ? 'pill-amber'
                                : 'pill-neutral'
                        }`}
                      >
                        {h.channel === 'whatsapp'
                          ? 'WhatsApp'
                          : h.channel === 'sms'
                            ? 'SMS'
                            : h.channel === 'scheduled'
                              ? 'শিডিউল করা'
                              : 'কপি'}
                      </span>
                      <span style={{ color: 'var(--text-muted)' }}>
                        {formatBnDateMedium(h.createdAt)}
                        {h.remindFromDate ? ` · তারিখ: ${formatBnDateMedium(h.remindFromDate)}` : ''}
                      </span>
                    </div>
                    <p style={{ color: 'var(--text-secondary)', whiteSpace: 'pre-line' }}>
                      {h.message}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
