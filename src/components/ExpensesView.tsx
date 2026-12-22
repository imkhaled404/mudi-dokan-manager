'use client';

import React, { useMemo, useState } from 'react';
import { Plus, Search, Trash2, User, Wallet } from 'lucide-react';
import type { BootstrapData } from '@/lib/types';
import { formatBnDateShort, formatTaka, toBnDigits, toISODateLocal } from '@/lib/format';

interface ExpensesViewProps {
  data: BootstrapData;
  onRefresh: () => Promise<void>;
  onToast: (msg: string, isError?: boolean) => void;
  onOpenAddExpense: () => void;
}

type ExpTime = 'all' | 'daily' | 'weekly' | 'monthly' | 'this_month' | 'custom';

export default function ExpensesView({
  data,
  onRefresh,
  onToast,
  onOpenAddExpense,
}: ExpensesViewProps) {
  const [search, setSearch] = useState('');
  const [scopeFilter, setScopeFilter] = useState<'all' | 'shop' | 'personal'>('all');
  const [timeFilter, setTimeFilter] = useState<ExpTime>('all');
  const [customFrom, setCustomFrom] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return toISODateLocal(d);
  });
  const [customTo, setCustomTo] = useState(() => toISODateLocal(new Date()));

  const last30Totals = useMemo(() => {
    const cutoff = new Date();
    cutoff.setDate(cutoff.getDate() - 30);
    let shop = 0;
    let personal = 0;
    for (const e of data.expenses) {
      if (new Date(e.expenseDate) >= cutoff) {
        if (e.scope === 'shop') shop += e.amount;
        else personal += e.amount;
      }
    }
    return { shop, personal };
  }, [data.expenses]);

  const filtered = useMemo(() => {
    const now = new Date();
    const todayISO = toISODateLocal(now);
    const q = search.trim().toLowerCase();

    return data.expenses.filter((e) => {
      if (scopeFilter !== 'all' && e.scope !== scopeFilter) return false;
      if (
        q &&
        !e.category.toLowerCase().includes(q) &&
        !e.note.toLowerCase().includes(q)
      ) {
        return false;
      }

      const d = new Date(e.expenseDate);
      if (timeFilter === 'daily') {
        return toISODateLocal(d) === todayISO;
      }
      if (timeFilter === 'weekly') {
        const cut = new Date(now);
        cut.setDate(now.getDate() - 6);
        cut.setHours(0, 0, 0, 0);
        return d >= cut;
      }
      if (timeFilter === 'monthly') {
        const cut = new Date(now);
        cut.setDate(now.getDate() - 29);
        cut.setHours(0, 0, 0, 0);
        return d >= cut;
      }
      if (timeFilter === 'this_month') {
        return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
      }
      if (timeFilter === 'custom') {
        const s = new Date(`${customFrom}T00:00:00`);
        const en = new Date(`${customTo}T23:59:59`);
        return d >= s && d <= en;
      }
      return true;
    });
  }, [data.expenses, scopeFilter, search, timeFilter, customFrom, customTo]);

  const filteredTotals = useMemo(() => {
    let shop = 0;
    let personal = 0;
    for (const e of filtered) {
      if (e.scope === 'shop') shop += e.amount;
      else personal += e.amount;
    }
    return { shop, personal, total: shop + personal };
  }, [filtered]);

  async function deleteExpense(id: number) {
    if (!confirm('এই খরচটি মুছে ফেলতে চান?')) return;
    const res = await fetch(`/api/expenses/${id}`, { method: 'DELETE' });
    if (res.ok) {
      await onRefresh();
      onToast('খরচ মুছে ফেলা হয়েছে।');
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* 2 KPI Cards + Big Orange Add Card */}
      <div className="kpi-grid-3">
        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">দোকানের খরচ, ৩০ দিন</span>
            <span className="kpi-icon orange">
              <Wallet size={17} />
            </span>
          </div>
          <div className="kpi-value">{formatTaka(last30Totals.shop)}</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">আপনার ব্যক্তিগত খরচ, ৩০ দিন</span>
            <span className="kpi-icon">
              <User size={17} />
            </span>
          </div>
          <div className="kpi-value">{formatTaka(last30Totals.personal)}</div>
        </div>

        <button
          id="expenses-add-big-btn"
          type="button"
          className="kpi-card accent clickable"
          style={{ alignItems: 'center', justifyContent: 'center', minHeight: 112 }}
          onClick={onOpenAddExpense}
        >
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 17, fontWeight: 700 }}>
            <Plus size={20} />
            খরচ লিখুন
          </span>
        </button>
      </div>

      {/* Filters */}
      <div className="card card-pad" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
          <div className="input-icon-wrap" style={{ flex: '1 1 240px' }}>
            <Search size={16} className="input-icon-left" />
            <input
              className="input"
              placeholder="ক্যাটাগরি বা নোট দিয়ে খুঁজুন"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="segmented">
            <button
              type="button"
              className={`seg-btn ${scopeFilter === 'all' ? 'active' : ''}`}
              onClick={() => setScopeFilter('all')}
            >
              সব
            </button>
            <button
              type="button"
              className={`seg-btn ${scopeFilter === 'shop' ? 'active' : ''}`}
              onClick={() => setScopeFilter('shop')}
            >
              দোকান
            </button>
            <button
              type="button"
              className={`seg-btn ${scopeFilter === 'personal' ? 'active' : ''}`}
              onClick={() => setScopeFilter('personal')}
            >
              ব্যক্তিগত
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <div className="segmented" style={{ flexWrap: 'wrap' }}>
            {(
              [
                ['all', 'সব সময়'],
                ['daily', 'দৈনিক'],
                ['weekly', 'সাপ্তাহিক'],
                ['monthly', 'মাসিক'],
                ['this_month', 'এই মাস'],
                ['custom', 'কাস্টম'],
              ] as [ExpTime, string][]
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                className={`seg-btn ${timeFilter === k ? 'active' : ''}`}
                onClick={() => setTimeFilter(k)}
              >
                {label}
              </button>
            ))}
          </div>

          {timeFilter === 'custom' && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, width: '100%', flexWrap: 'wrap' }}>
              <input
                type="date"
                className="input"
                style={{ flex: '1 1 130px', width: 'auto' }}
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
              />
              <span>–</span>
              <input
                type="date"
                className="input"
                style={{ flex: '1 1 130px', width: 'auto' }}
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
              />
            </div>
          )}
        </div>
      </div>

      {/* Summary Strip */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: 8,
          fontSize: 13.5,
          padding: '0 4px',
        }}
      >
        <span style={{ color: 'var(--text-secondary)' }}>
          {toBnDigits(filtered.length)}টি খরচ
        </span>
        <div style={{ display: 'flex', gap: 14, flexWrap: 'wrap' }}>
          <span>
            দোকান <strong>{formatTaka(filteredTotals.shop)}</strong>
          </span>
          <span>
            ব্যক্তিগত <strong>{formatTaka(filteredTotals.personal)}</strong>
          </span>
          <span>
            মোট <strong>{formatTaka(filteredTotals.total)}</strong>
          </span>
        </div>
      </div>

      {/* Expense List */}
      <div className="card" style={{ overflow: 'hidden' }}>
        {filtered.length === 0 ? (
          <div style={{ padding: 28, textAlign: 'center', color: 'var(--text-muted)' }}>
            কোনো খরচ পাওয়া যায়নি।
          </div>
        ) : (
          filtered.map((e) => (
            <div key={e.id} className="entity-row">
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <span className={`kpi-icon ${e.scope === 'shop' ? 'orange' : 'amber'}`}>
                  {e.scope === 'shop' ? <Wallet size={17} /> : <User size={17} />}
                </span>
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <strong style={{ fontSize: 15 }}>{e.category}</strong>
                    <span className={`pill ${e.scope === 'shop' ? 'pill-brand' : 'pill-amber'}`}>
                      {e.scope === 'shop' ? 'দোকান' : 'মালিক'}
                    </span>
                  </div>
                  <div style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
                    {formatBnDateShort(e.expenseDate)}
                    {e.note ? ` · ${e.note}` : ''}
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <strong style={{ fontSize: 15.5 }}>{formatTaka(e.amount)}</strong>
                <button
                  type="button"
                  className="btn-icon danger"
                  title="মুছুন"
                  onClick={() => deleteExpense(e.id)}
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
