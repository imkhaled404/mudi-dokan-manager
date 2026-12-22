'use client';

import React, { useMemo, useState } from 'react';
import {
  Banknote,
  Calendar,
  List,
  MessageCircle,
  Pencil,
  Plus,
  Send,
  Users,
  X,
} from 'lucide-react';
import type { BootstrapData, Customer } from '@/lib/types';
import {
  daysOverdue,
  formatBnDateShort,
  formatTaka,
  getInitialsBn,
  getNextMonday,
  toBnDigits,
  toISODateLocal,
} from '@/lib/format';

interface CustomersDueViewProps {
  data: BootstrapData;
  onRefresh: () => Promise<void>;
  onToast: (msg: string, isError?: boolean) => void;
  onOpenReminder: (customer: Customer) => void;
  onOpenLedger: (customerId: number) => void;
}

type DueTimeFilter = 'all' | 'overdue' | 'next7' | 'this_month' | 'all_including_paid';

export default function CustomersDueView({
  data,
  onRefresh,
  onToast,
  onOpenReminder,
  onOpenLedger,
}: CustomersDueViewProps) {
  const [timeFilter, setTimeFilter] = useState<DueTimeFilter>('all');
  const [addCustOpen, setAddCustOpen] = useState(false);
  const [txModal, setTxModal] = useState<{
    type: 'manual_due' | 'payment';
    customerId: number | null;
  } | null>(null);
  const [bulkOpen, setBulkOpen] = useState(false);

  // Add customer form
  const [cName, setCName] = useState('');
  const [cPhone, setCPhone] = useState('');
  const [cAddr, setCAddr] = useState('');
  const [cOpening, setCOpening] = useState('0');
  const [cDueDate, setCDueDate] = useState(() => toISODateLocal(getNextMonday()));

  // Transaction form
  const [txCustId, setTxCustId] = useState('');
  const [txAmount, setTxAmount] = useState('');
  const [txDueDate, setTxDueDate] = useState(() => toISODateLocal(getNextMonday()));
  const [txNote, setTxNote] = useState('');
  const [saving, setSaving] = useState(false);

  const filteredCustomers = useMemo(() => {
    const today = new Date();
    return data.customers
      .filter((c) => {
        if (timeFilter === 'all_including_paid') return true;
        if (c.currentDue <= 0) return false;
        const overdue = daysOverdue(c.dueDate);
        if (timeFilter === 'overdue') return overdue > 0;
        if (timeFilter === 'next7') {
          return overdue <= 0 && overdue >= -7;
        }
        if (timeFilter === 'this_month') {
          if (!c.dueDate) return false;
          const d = new Date(c.dueDate);
          return (
            d.getMonth() === today.getMonth() && d.getFullYear() === today.getFullYear()
          );
        }
        return true;
      })
      .sort((a, b) => b.currentDue - a.currentDue);
  }, [data.customers, timeFilter]);

  const totalReceivable = useMemo(
    () => filteredCustomers.reduce((acc, c) => acc + c.currentDue, 0),
    [filteredCustomers]
  );

  const allDueCustomers = useMemo(
    () => data.customers.filter((c) => c.currentDue > 0).sort((a, b) => b.currentDue - a.currentDue),
    [data.customers]
  );

  function openTx(type: 'manual_due' | 'payment', customer: Customer | null) {
    setTxCustId(customer ? String(customer.id) : allDueCustomers[0] ? String(allDueCustomers[0].id) : data.customers[0] ? String(data.customers[0].id) : '');
    setTxAmount(type === 'payment' && customer ? String(customer.currentDue) : '');
    setTxDueDate(toISODateLocal(getNextMonday()));
    setTxNote('');
    setTxModal({ type, customerId: customer ? customer.id : null });
  }

  async function saveCustomer(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/customers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: cName,
          phone: cPhone,
          address: cAddr,
          openingBalance: Number(cOpening || 0),
          dueDate: Number(cOpening || 0) > 0 ? cDueDate : null,
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        onToast(err.error || 'ক্রেতা যোগ করা যায়নি।', true);
      } else {
        setAddCustOpen(false);
        setCName('');
        setCPhone('');
        setCAddr('');
        setCOpening('0');
        await onRefresh();
        onToast('নতুন ক্রেতা যোগ হয়েছে।');
      }
    } finally {
      setSaving(false);
    }
  }

  async function submitTx(e: React.FormEvent) {
    e.preventDefault();
    if (!txModal || !txCustId) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/customers/${txCustId}/transactions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: txModal.type,
          amount: Number(txAmount),
          dueDate: txModal.type === 'manual_due' ? txDueDate : null,
          note: txNote,
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        onToast(err.error || 'লেনদেন সংরক্ষণ করা যায়নি।', true);
      } else {
        setTxModal(null);
        await onRefresh();
        onToast(
          txModal.type === 'manual_due'
            ? 'হাতে লেখা বাকি যোগ হয়েছে।'
            : 'ক্রেতার কাছ থেকে টাকা আদায় সংরক্ষিত হয়েছে।'
        );
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Top Action Row */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          flexWrap: 'wrap',
        }}
      >
        <div
          className="card"
          style={{
            padding: '12px 14px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            flexWrap: 'wrap',
            flex: '1 1 280px',
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <span className="kpi-icon amber">
              <Users size={17} />
            </span>
            <div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>মোট আদায়যোগ্য</div>
              <strong style={{ fontSize: 19, color: 'var(--amber)' }}>
                {formatTaka(totalReceivable)}
              </strong>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <Calendar size={15} style={{ color: 'var(--text-muted)' }} />
            <select
              className="select"
              style={{ width: 'auto', padding: '6px 10px', fontSize: 13 }}
              value={timeFilter}
              onChange={(e) => setTimeFilter(e.target.value as DueTimeFilter)}
            >
              <option value="all">সব সময়</option>
              <option value="overdue">তারিখ পেরিয়েছে</option>
              <option value="next7">আগামী ৭ দিনে</option>
              <option value="this_month">এই মাসে</option>
              <option value="all_including_paid">পরিশোধিতসহ সব</option>
            </select>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', flex: '1 1 260px', justifyContent: 'flex-end' }}>
          {allDueCustomers.length > 0 && (
            <button
              id="bulk-due-reminder-btn"
              className="btn btn-whatsapp"
              onClick={() => setBulkOpen(true)}
            >
              <MessageCircle size={16} />
              বকেয়া মেসেজ ({toBnDigits(allDueCustomers.length)})
            </button>
          )}
          <button
            id="manual-due-btn"
            className="btn btn-outline"
            onClick={() => openTx('manual_due', null)}
          >
            <Pencil size={15} />
            বাকি লিখুন
          </button>
          <button
            id="add-customer-btn"
            className="btn btn-primary"
            onClick={() => setAddCustOpen(true)}
          >
            <Plus size={16} />
            ক্রেতা যোগ
          </button>
        </div>
      </div>

      {/* Customer Due List */}
      <div className="card" style={{ overflow: 'hidden' }}>
        {filteredCustomers.length === 0 ? (
          <div style={{ padding: 32, textAlign: 'center', color: 'var(--text-muted)' }}>
            এই ফিল্টারে কোনো বাকির ক্রেতা নেই।
          </div>
        ) : (
          filteredCustomers.map((c) => {
            const overdue = c.currentDue > 0 ? daysOverdue(c.dueDate) : 0;
            return (
              <div key={c.id} className="entity-row">
                <div style={{ display: 'flex', alignItems: 'center', gap: 14, minWidth: 0 }}>
                  <div className="entity-avatar">{getInitialsBn(c.name)}</div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <strong style={{ fontSize: 15.5 }}>{c.name}</strong>
                      {c.lastReminderAt && (
                        <span className="pill pill-green">
                          শেষ মেসেজ: {formatBnDateShort(c.lastReminderAt)}
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: 13, color: 'var(--text-muted)' }}>
                      {c.phone || 'ফোন নেই'} ·{' '}
                      {c.lastPaymentDate
                        ? `সর্বশেষ আদায় ${formatTaka(c.lastPaymentAmount || 0)}, ${formatBnDateShort(c.lastPaymentDate)}`
                        : 'এখনও পরিশোধ নেই'}
                    </div>
                    {c.currentDue > 0 && c.dueDate && (
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 4, flexWrap: 'wrap' }}>
                        <span style={{ fontSize: 12.5, color: 'var(--text-secondary)' }}>
                          পরিশোধের তারিখ {formatBnDateShort(c.dueDate)}
                        </span>
                        {overdue > 0 && (
                          <span className="pill pill-red">
                            {toBnDigits(overdue)} দিন দেরি
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                  <strong
                    style={{
                      fontSize: 17,
                      color: c.currentDue > 0 ? 'var(--amber)' : 'var(--green)',
                      marginRight: 6,
                    }}
                  >
                    {c.currentDue > 0 ? formatTaka(c.currentDue) : 'পরিশোধিত'}
                  </strong>

                  {c.currentDue > 0 && (
                    <button
                      type="button"
                      className="btn btn-whatsapp btn-sm"
                      onClick={() => onOpenReminder(c)}
                    >
                      <MessageCircle size={15} />
                      মেসেজ
                    </button>
                  )}

                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={() => openTx('manual_due', c)}
                  >
                    + বাকি
                  </button>

                  <button
                    type="button"
                    className="btn-icon"
                    title="হিসাবের খাতা দেখুন"
                    onClick={() => onOpenLedger(c.id)}
                  >
                    <List size={16} />
                  </button>

                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    disabled={c.currentDue <= 0}
                    onClick={() => openTx('payment', c)}
                  >
                    <Banknote size={15} />
                    আদায়
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Bulk Due Reminder Hub Modal */}
      {bulkOpen && (
        <div className="modal-backdrop" onClick={() => setBulkOpen(false)}>
          <div className="modal-box wide" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <div>
                <h3>সব বকেয়া ক্রেতাকে মেসেজ পাঠান</h3>
                <p style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                  আগামী সোমবার ({formatBnDateShort(getNextMonday())}) থেকে পরিশোধের রিমাইন্ডার পাঠাতে ক্রেতা বেছে নিন
                </p>
              </div>
              <button className="btn-icon" onClick={() => setBulkOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <div className="modal-body">
              {allDueCustomers.map((c) => (
                <div
                  key={c.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 12,
                    padding: '12px 14px',
                    borderRadius: 12,
                    background: 'var(--surface-subtle)',
                    border: '1px solid var(--border)',
                  }}
                >
                  <div>
                    <div style={{ fontWeight: 700 }}>{c.name}</div>
                    <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                      {c.phone || 'ফোন নেই'} · বাকি{' '}
                      <strong style={{ color: 'var(--amber)' }}>{formatTaka(c.currentDue)}</strong>
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-whatsapp btn-sm"
                    onClick={() => {
                      setBulkOpen(false);
                      onOpenReminder(c);
                    }}
                  >
                    <Send size={14} />
                    মেসেজ লিখুন
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Add Customer Modal */}
      {addCustOpen && (
        <div className="modal-backdrop" onClick={() => setAddCustOpen(false)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <h3>নতুন ক্রেতা যোগ করুন</h3>
              <button className="btn-icon" onClick={() => setAddCustOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={saveCustomer}>
              <div className="modal-body">
                <div className="field">
                  <label>ক্রেতার নাম</label>
                  <input
                    className="input"
                    placeholder="যেমন: মিসেস আক্তার"
                    value={cName}
                    onChange={(e) => setCName(e.target.value)}
                    required
                  />
                </div>
                <div className="form-grid-2">
                  <div className="field">
                    <label>মোবাইল নম্বর</label>
                    <input
                      type="tel"
                      className="input"
                      placeholder="017XX-XXXXXX"
                      value={cPhone}
                      onChange={(e) => setCPhone(e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label>ঠিকানা</label>
                    <input
                      className="input"
                      placeholder="এলাকা / রোড"
                      value={cAddr}
                      onChange={(e) => setCAddr(e.target.value)}
                    />
                  </div>
                </div>
                <div className="form-grid-2">
                  <div className="field">
                    <label>আগের জের / বাকি (৳)</label>
                    <input
                      type="number"
                      min="0"
                      step="any"
                      className="input"
                      value={cOpening}
                      onChange={(e) => setCOpening(e.target.value)}
                    />
                  </div>
                  <div className="field">
                    <label>পরিশোধের তারিখ</label>
                    <input
                      type="date"
                      className="input"
                      value={cDueDate}
                      onChange={(e) => setCDueDate(e.target.value)}
                    />
                  </div>
                </div>
              </div>
              <div className="modal-foot">
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => setAddCustOpen(false)}
                >
                  বাতিল
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'সংরক্ষণ হচ্ছে...' : 'ক্রেতা যোগ করুন'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Manual Due / Collect Payment Modal */}
      {txModal && (
        <div className="modal-backdrop" onClick={() => setTxModal(null)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <h3>
                {txModal.type === 'manual_due' ? 'হাতে লেখা বাকি যোগ করুন' : 'বাকি টাকা আদায়'}
              </h3>
              <button className="btn-icon" onClick={() => setTxModal(null)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={submitTx}>
              <div className="modal-body">
                <div className="field">
                  <label>ক্রেতা</label>
                  <select
                    className="select"
                    value={txCustId}
                    onChange={(e) => setTxCustId(e.target.value)}
                    required
                  >
                    <option value="">-- ক্রেতা নির্বাচন করুন --</option>
                    {data.customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} (বর্তমান বাকি: {formatTaka(c.currentDue)})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-grid-2">
                  <div className="field">
                    <label>টাকার পরিমাণ (৳)</label>
                    <input
                      type="number"
                      min="1"
                      step="any"
                      className="input"
                      placeholder="আংশিক বা পূর্ণ পরিমাণ"
                      value={txAmount}
                      onChange={(e) => setTxAmount(e.target.value)}
                      required
                    />
                  </div>
                  {txModal.type === 'manual_due' && (
                    <div className="field">
                      <label>পরিশোধের তারিখ</label>
                      <input
                        type="date"
                        className="input"
                        value={txDueDate}
                        onChange={(e) => setTxDueDate(e.target.value)}
                      />
                    </div>
                  )}
                </div>

                <div className="field">
                  <label>নোট</label>
                  <input
                    className="input"
                    placeholder={
                      txModal.type === 'manual_due'
                        ? 'যেমন: পুরোনো খাতার বাকি'
                        : 'যেমন: নগদ / বিকাশ আদায়'
                    }
                    value={txNote}
                    onChange={(e) => setTxNote(e.target.value)}
                  />
                </div>
              </div>
              <div className="modal-foot">
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => setTxModal(null)}
                >
                  বাতিল
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving
                    ? 'সংরক্ষণ হচ্ছে...'
                    : txModal.type === 'manual_due'
                      ? 'বাকি সংরক্ষণ করুন'
                      : 'আদায় নিশ্চিত করুন'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
