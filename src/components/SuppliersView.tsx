'use client';

import React, { useMemo, useState } from 'react';
import {
  Banknote,
  Clock,
  CreditCard,
  List,
  Pencil,
  Plus,
  Search,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import type { BootstrapData, Supplier } from '@/lib/types';
import {
  daysOverdue,
  formatBnDateShort,
  formatTaka,
  getInitialsBn,
  getNextMonday,
  toBnDigits,
  toISODateLocal,
} from '@/lib/format';

interface SuppliersViewProps {
  data: BootstrapData;
  onRefresh: () => Promise<void>;
  onToast: (msg: string, isError?: boolean) => void;
  onOpenLedger: (supplierId: number) => void;
}

const SUPPLIER_CATS = ['শস্য', 'তেল', 'ডাল', 'মসলা', 'দুগ্ধজাত', 'পানীয়', 'সবজি', 'বেকারি', 'মুদি'];

export default function SuppliersView({
  data,
  onRefresh,
  onToast,
  onOpenLedger,
}: SuppliersViewProps) {
  const [search, setSearch] = useState('');
  const [balanceFilter, setBalanceFilter] = useState<'all' | 'due' | 'overdue' | 'paid'>('all');
  const [catFilter, setCatFilter] = useState('all');
  const [sortBy, setSortBy] = useState<'name' | 'balance' | 'due_date'>('name');

  const [editModal, setEditModal] = useState<{ open: boolean; supplier: Supplier | null }>({
    open: false,
    supplier: null,
  });
  const [payModal, setPayModal] = useState<Supplier | null>(null);

  // Add/Edit form
  const [sName, setSName] = useState('');
  const [sCat, setSCat] = useState('শস্য');
  const [sPhone, setSPhone] = useState('');
  const [sAddr, setSAddr] = useState('');
  const [sOpening, setSOpening] = useState('0');
  const [sDueDate, setSDueDate] = useState(() => toISODateLocal(getNextMonday()));

  // Pay form
  const [payAmount, setPayAmount] = useState('');
  const [payNote, setPayNote] = useState('');
  const [saving, setSaving] = useState(false);

  const categories = useMemo(() => {
    const set = new Set<string>(SUPPLIER_CATS);
    data.suppliers.forEach((s) => set.add(s.category));
    return Array.from(set);
  }, [data.suppliers]);

  const summary = useMemo(() => {
    const totalPayable = data.suppliers.reduce((acc, s) => acc + s.currentBalance, 0);
    const waitingCount = data.suppliers.filter((s) => s.currentBalance > 0).length;
    return { count: data.suppliers.length, totalPayable, waitingCount };
  }, [data.suppliers]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = data.suppliers.filter((s) => {
      if (catFilter !== 'all' && s.category !== catFilter) return false;
      if (balanceFilter === 'due' && s.currentBalance <= 0) return false;
      if (balanceFilter === 'paid' && s.currentBalance > 0) return false;
      if (balanceFilter === 'overdue' && !(s.currentBalance > 0 && daysOverdue(s.dueDate) > 0)) {
        return false;
      }
      if (
        q &&
        !s.name.toLowerCase().includes(q) &&
        !s.phone.toLowerCase().includes(q) &&
        !s.category.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });

    return list.sort((a, b) => {
      if (sortBy === 'balance') return b.currentBalance - a.currentBalance;
      if (sortBy === 'due_date') {
        return (a.dueDate || '9999-12-31').localeCompare(b.dueDate || '9999-12-31');
      }
      return a.name.localeCompare(b.name, 'bn');
    });
  }, [data.suppliers, search, balanceFilter, catFilter, sortBy]);

  function openAdd() {
    setSName('');
    setSCat('শস্য');
    setSPhone('');
    setSAddr('');
    setSOpening('0');
    setSDueDate(toISODateLocal(getNextMonday()));
    setEditModal({ open: true, supplier: null });
  }

  function openEdit(supplier: Supplier) {
    setSName(supplier.name);
    setSCat(supplier.category);
    setSPhone(supplier.phone);
    setSAddr(supplier.address);
    setSOpening(String(supplier.openingBalance));
    setSDueDate(supplier.dueDate || toISODateLocal(getNextMonday()));
    setEditModal({ open: true, supplier });
  }

  function openPay(supplier: Supplier) {
    setPayAmount(String(supplier.currentBalance));
    setPayNote('');
    setPayModal(supplier);
  }

  async function saveSupplier(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name: sName,
        category: sCat,
        phone: sPhone,
        address: sAddr,
        openingBalance: Number(sOpening || 0),
        dueDate: sDueDate || null,
      };
      const url = editModal.supplier ? `/api/suppliers/${editModal.supplier.id}` : '/api/suppliers';
      const method = editModal.supplier ? 'PATCH' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json();
        onToast(err.error || 'সরবরাহকারী সংরক্ষণ করা যায়নি।', true);
      } else {
        setEditModal({ open: false, supplier: null });
        await onRefresh();
        onToast(editModal.supplier ? 'সরবরাহকারী আপডেট হয়েছে।' : 'নতুন সরবরাহকারী যোগ হয়েছে।');
      }
    } finally {
      setSaving(false);
    }
  }

  async function deleteSupplier(supplier: Supplier) {
    if (!confirm(`"${supplier.name}" মুছে ফেলতে চান?`)) return;
    const res = await fetch(`/api/suppliers/${supplier.id}`, { method: 'DELETE' });
    if (res.ok) {
      await onRefresh();
      onToast(`"${supplier.name}" মুছে ফেলা হয়েছে।`);
    }
  }

  async function submitPay(e: React.FormEvent) {
    e.preventDefault();
    if (!payModal) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/suppliers/${payModal.id}/transactions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          type: 'payment',
          amount: Number(payAmount),
          note: payNote || 'সরবরাহকারীকে পরিশোধ',
        }),
      });
      if (!res.ok) {
        const err = await res.json();
        onToast(err.error || 'পরিশোধ সংরক্ষণ করা যায়নি।', true);
      } else {
        setPayModal(null);
        await onRefresh();
        onToast(`${payModal.name}-কে পরিশোধ সংরক্ষিত হয়েছে।`);
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* 3 KPI Cards */}
      <div className="kpi-grid-3">
        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">সরবরাহকারী</span>
            <span className="kpi-icon orange">
              <Truck size={17} />
            </span>
          </div>
          <div className="kpi-value">{toBnDigits(summary.count)}</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">মোট দেনা</span>
            <span className="kpi-icon red">
              <CreditCard size={17} />
            </span>
          </div>
          <div className="kpi-value red">{formatTaka(summary.totalPayable)}</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">পরিশোধের অপেক্ষায়</span>
            <span className="kpi-icon">
              <Clock size={17} />
            </span>
          </div>
          <div className="kpi-value">{toBnDigits(summary.waitingCount)}</div>
        </div>
      </div>

      {/* Filters Row */}
      <div className="filter-bar">
        <div className="input-icon-wrap" style={{ flex: '1 1 200px' }}>
          <Search size={16} className="input-icon-left" />
          <input
            className="input"
            placeholder="কোম্পানি, নাম বা ফোন দিয়ে খুঁজুন"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          className="select"
          style={{ flex: '1 1 135px', width: 'auto' }}
          value={balanceFilter}
          onChange={(e) => setBalanceFilter(e.target.value as typeof balanceFilter)}
        >
          <option value="all">সব ব্যালেন্স</option>
          <option value="due">দেনা আছে</option>
          <option value="overdue">তারিখ পেরিয়েছে</option>
          <option value="paid">পরিশোধিত</option>
        </select>
        <select
          className="select"
          style={{ flex: '1 1 135px', width: 'auto' }}
          value={catFilter}
          onChange={(e) => setCatFilter(e.target.value)}
        >
          <option value="all">সব ক্যাটাগরি</option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select
          className="select"
          style={{ flex: '1 1 135px', width: 'auto' }}
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
        >
          <option value="name">নাম অনুযায়ী</option>
          <option value="balance">বেশি দেনা আগে</option>
          <option value="due_date">পরিশোধের তারিখ</option>
        </select>
        <button className="btn btn-primary" onClick={openAdd}>
          <Plus size={16} />
          সরবরাহকারী যোগ
        </button>
      </div>

      {/* Suppliers Table (auto-cards on mobile) */}
      <div className="card" style={{ overflow: 'hidden' }}>
        <div className="table-wrap">
          <table className="data-table mobile-cards">
            <thead>
              <tr>
                <th>সরবরাহকারী</th>
                <th>ক্যাটাগরি</th>
                <th>ফোন</th>
                <th>সর্বশেষ পরিশোধ</th>
                <th>পরিশোধের তারিখ</th>
                <th>বাকি</th>
                <th className="text-right">অ্যাকশন</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((s) => {
                const overdue = s.currentBalance > 0 ? daysOverdue(s.dueDate) : 0;
                return (
                  <tr key={s.id}>
                    <td data-primary="true">
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <span className="entity-avatar" style={{ width: 34, height: 34, fontSize: 12.5 }}>
                          {getInitialsBn(s.name)}
                        </span>
                        <strong style={{ fontSize: 15 }}>{s.name}</strong>
                      </div>
                    </td>
                    <td data-label="ক্যাটাগরি">
                      <span className="pill pill-neutral">{s.category}</span>
                    </td>
                    <td data-label="ফোন" style={{ color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>
                      {s.phone || '—'}
                    </td>
                    <td data-label="সর্বশেষ পরিশোধ" style={{ color: 'var(--text-muted)', fontSize: 13 }}>
                      {s.lastPaymentDate
                        ? `${formatTaka(s.lastPaymentAmount || 0)}, ${formatBnDateShort(s.lastPaymentDate)}`
                        : 'এখনও পরিশোধ নেই'}
                    </td>
                    <td data-label="পরিশোধের তারিখ">
                      {s.currentBalance > 0 && s.dueDate ? (
                        <div style={{ display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                          <span style={{ fontSize: 13 }}>{formatBnDateShort(s.dueDate)}</span>
                          {overdue > 0 && (
                            <span className="pill pill-red">{toBnDigits(overdue)} দিন দেরি</span>
                          )}
                        </div>
                      ) : (
                        <span style={{ color: 'var(--text-muted)' }}>—</span>
                      )}
                    </td>
                    <td data-label="বাকি">
                      {s.currentBalance > 0 ? (
                        <strong style={{ color: 'var(--red)', fontSize: 14.5 }}>
                          {formatTaka(s.currentBalance)}
                        </strong>
                      ) : (
                        <span className="pill pill-green">পরিশোধিত</span>
                      )}
                    </td>
                    <td className="text-right" data-actions="true">
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                        <button
                          className="btn btn-secondary btn-xs"
                          disabled={s.currentBalance <= 0}
                          onClick={() => openPay(s)}
                        >
                          <Banknote size={13} />
                          পরিশোধ
                        </button>
                        <button
                          className="btn-icon"
                          title="হিসাবের খাতা"
                          onClick={() => onOpenLedger(s.id)}
                        >
                          <List size={15} />
                        </button>
                        <button
                          className="btn-icon"
                          title="সম্পাদনা"
                          onClick={() => openEdit(s)}
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          className="btn-icon danger"
                          title="মুছুন"
                          onClick={() => deleteSupplier(s)}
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

      {/* Add/Edit Supplier Modal */}
      {editModal.open && (
        <div
          className="modal-backdrop"
          onClick={() => setEditModal({ open: false, supplier: null })}
        >
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <h3>{editModal.supplier ? 'সরবরাহকারী সম্পাদনা' : 'নতুন সরবরাহকারী যোগ'}</h3>
              <button
                className="btn-icon"
                onClick={() => setEditModal({ open: false, supplier: null })}
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={saveSupplier}>
              <div className="modal-body">
                <div className="field">
                  <label>কোম্পানি / সরবরাহকারীর নাম</label>
                  <input
                    className="input"
                    value={sName}
                    onChange={(e) => setSName(e.target.value)}
                    required
                  />
                </div>
                <div className="form-grid-2">
                  <div className="field">
                    <label>ক্যাটাগরি</label>
                    <select className="select" value={sCat} onChange={(e) => setSCat(e.target.value)}>
                      {categories.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="field">
                    <label>ফোন নম্বর</label>
                    <input
                      type="tel"
                      className="input"
                      value={sPhone}
                      onChange={(e) => setSPhone(e.target.value)}
                    />
                  </div>
                </div>
                <div className="field">
                  <label>ঠিকানা</label>
                  <input
                    className="input"
                    value={sAddr}
                    onChange={(e) => setSAddr(e.target.value)}
                  />
                </div>
                <div className="form-grid-2">
                  {!editModal.supplier && (
                    <div className="field">
                      <label>শুরুর দেনা (৳)</label>
                      <input
                        type="number"
                        min="0"
                        step="any"
                        className="input"
                        value={sOpening}
                        onChange={(e) => setSOpening(e.target.value)}
                      />
                    </div>
                  )}
                  <div className="field">
                    <label>পরিশোধের তারিখ</label>
                    <input
                      type="date"
                      className="input"
                      value={sDueDate}
                      onChange={(e) => setSDueDate(e.target.value)}
                    />
                  </div>
                </div>
              </div>
              <div className="modal-foot">
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => setEditModal({ open: false, supplier: null })}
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

      {/* Pay Supplier Modal */}
      {payModal && (
        <div className="modal-backdrop" onClick={() => setPayModal(null)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <h3>সরবরাহকারীকে পরিশোধ – {payModal.name}</h3>
              <button className="btn-icon" onClick={() => setPayModal(null)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={submitPay}>
              <div className="modal-body">
                <div style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}>
                  মোট দেনা:{' '}
                  <strong style={{ color: 'var(--red)' }}>
                    {formatTaka(payModal.currentBalance)}
                  </strong>
                </div>
                <div className="field">
                  <label>পরিশোধের পরিমাণ (৳)</label>
                  <input
                    type="number"
                    min="1"
                    step="any"
                    className="input"
                    value={payAmount}
                    onChange={(e) => setPayAmount(e.target.value)}
                    required
                  />
                </div>
                <div className="field">
                  <label>নোট</label>
                  <input
                    className="input"
                    placeholder="যেমন: নগদ / ব্যাংক ট্রান্সফার"
                    value={payNote}
                    onChange={(e) => setPayNote(e.target.value)}
                  />
                </div>
              </div>
              <div className="modal-foot">
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => setPayModal(null)}
                >
                  বাতিল
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'সংরক্ষণ হচ্ছে...' : 'পরিশোধ নিশ্চিত করুন'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
