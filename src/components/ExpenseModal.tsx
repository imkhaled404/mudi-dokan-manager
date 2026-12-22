'use client';

import React, { useState } from 'react';
import { X } from 'lucide-react';
import { toISODateLocal } from '@/lib/format';

interface ExpenseModalProps {
  onClose: () => void;
  onCreated: () => void;
}

const SHOP_CATEGORIES = [
  'দোকান ভাড়া',
  'বিদ্যুৎ বিল',
  'কর্মচারীর বেতন',
  'পরিবহন',
  'প্যাকেজিং ও ব্যাগ',
  'মেরামত ও রক্ষণাবেক্ষণ',
  'অন্যান্য দোকান খরচ',
];

const PERSONAL_CATEGORIES = [
  'পরিবার',
  'চিকিৎসা',
  'শিক্ষা',
  'যাতায়াত',
  'ব্যক্তিগত কেনাকাটা',
  'অন্যান্য ব্যক্তিগত',
];

export default function ExpenseModal({ onClose, onCreated }: ExpenseModalProps) {
  const [scope, setScope] = useState<'shop' | 'personal'>('shop');
  const [category, setCategory] = useState(SHOP_CATEGORIES[0]);
  const [amount, setAmount] = useState('');
  const [note, setNote] = useState('');
  const [expenseDate, setExpenseDate] = useState(toISODateLocal(new Date()));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const categories = scope === 'shop' ? SHOP_CATEGORIES : PERSONAL_CATEGORIES;

  function switchScope(next: 'shop' | 'personal') {
    setScope(next);
    setCategory(next === 'shop' ? SHOP_CATEGORIES[0] : PERSONAL_CATEGORIES[0]);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    const num = Number(amount);
    if (!Number.isFinite(num) || num <= 0) {
      setError('সঠিক টাকার পরিমাণ লিখুন।');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch('/api/expenses', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scope, category, amount: num, note, expenseDate }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'খরচ যোগ করা যায়নি।');
      } else {
        onCreated();
      }
    } catch {
      setError('সংযোগ সমস্যা হয়েছে।');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-box" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h3>নতুন খরচ লিখুন</h3>
          <button className="btn-icon" onClick={onClose} aria-label="বন্ধ করুন">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            <div className="field">
              <label>খরচের ধরন</label>
              <div className="segmented" style={{ width: '100%' }}>
                <button
                  type="button"
                  style={{ flex: 1 }}
                  className={`seg-btn ${scope === 'shop' ? 'active' : ''}`}
                  onClick={() => switchScope('shop')}
                >
                  দোকানের খরচ
                </button>
                <button
                  type="button"
                  style={{ flex: 1 }}
                  className={`seg-btn ${scope === 'personal' ? 'active' : ''}`}
                  onClick={() => switchScope('personal')}
                >
                  মালিকের ব্যক্তিগত খরচ
                </button>
              </div>
              <span style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                {scope === 'shop'
                  ? 'দোকানের নিট মুনাফা থেকে এই খরচ বাদ যাবে।'
                  : 'ব্যক্তিগত খরচ আলাদা থাকায় দোকানের লাভের হিসাব ঠিক থাকবে।'}
              </span>
            </div>

            <div className="form-grid-2">
              <div className="field">
                <label>ক্যাটাগরি</label>
                <select
                  className="select"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                >
                  {categories.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label>টাকার পরিমাণ (৳)</label>
                <input
                  type="number"
                  min="1"
                  step="any"
                  className="input"
                  placeholder="যেমন: ১৫০০"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="field">
              <label>তারিখ</label>
              <input
                type="date"
                className="input"
                value={expenseDate}
                onChange={(e) => setExpenseDate(e.target.value)}
              />
            </div>

            <div className="field">
              <label>নোট / বিবরণ</label>
              <input
                type="text"
                className="input"
                placeholder="যেমন: মাসিক ভাড়া, ফ্রিজ ও লাইট..."
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </div>

            {error && <div style={{ color: 'var(--red)', fontSize: 13 }}>{error}</div>}
          </div>

          <div className="modal-foot">
            <button type="button" className="btn btn-outline" onClick={onClose}>
              বাতিল
            </button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'সংরক্ষণ হচ্ছে...' : 'খরচ সংরক্ষণ করুন'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
