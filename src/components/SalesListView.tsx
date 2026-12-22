'use client';

import React, { useMemo, useState } from 'react';
import {
  Banknote,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  MessageCircle,
  Search,
  ShoppingCart,
  TrendingUp,
  Users,
} from 'lucide-react';
import type { BootstrapData, Customer, Sale } from '@/lib/types';
import {
  formatBnDateFull,
  formatBnDateMedium,
  formatBnMonthYear,
  formatTaka,
  toBnDigits,
  toISODateLocal,
} from '@/lib/format';

interface SalesListViewProps {
  data: BootstrapData;
  onOpenReminder: (customer: Customer) => void;
}

type RangeMode = 'today' | 'daily' | 'weekly' | 'monthly' | 'custom';
type PayFilter = 'all' | 'cash' | 'due';

export default function SalesListView({ data, onOpenReminder }: SalesListViewProps) {
  const [rangeMode, setRangeMode] = useState<RangeMode>('today');
  const [payFilter, setPayFilter] = useState<PayFilter>('all');
  const [search, setSearch] = useState('');
  const [anchorDate, setAnchorDate] = useState<Date>(() => new Date());
  const [customFrom, setCustomFrom] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 7);
    return toISODateLocal(d);
  });
  const [customTo, setCustomTo] = useState(() => toISODateLocal(new Date()));
  const [expandedId, setExpandedId] = useState<number | null>(null);

  const { start, end, titleLabel, subLabel } = useMemo(() => {
    const base = new Date(
      anchorDate.getFullYear(),
      anchorDate.getMonth(),
      anchorDate.getDate()
    );
    const todayISO = toISODateLocal(new Date());

    if (rangeMode === 'today') {
      const s = new Date();
      s.setHours(0, 0, 0, 0);
      const e = new Date();
      e.setHours(23, 59, 59, 999);
      return {
        start: s,
        end: e,
        titleLabel: `আজ, ${formatBnDateFull(s)}`,
        subLabel: '',
      };
    }

    if (rangeMode === 'daily') {
      const s = new Date(base);
      s.setHours(0, 0, 0, 0);
      const e = new Date(base);
      e.setHours(23, 59, 59, 999);
      const isToday = toISODateLocal(s) === todayISO;
      return {
        start: s,
        end: e,
        titleLabel: `${isToday ? 'আজ, ' : ''}${formatBnDateFull(s)}`,
        subLabel: '',
      };
    }

    if (rangeMode === 'weekly') {
      const dayOfWeek = base.getDay(); // Saturday-start BD week or Sunday-start
      const s = new Date(base);
      s.setDate(base.getDate() - ((dayOfWeek + 1) % 7));
      s.setHours(0, 0, 0, 0);
      const e = new Date(s);
      e.setDate(s.getDate() + 6);
      e.setHours(23, 59, 59, 999);
      return {
        start: s,
        end: e,
        titleLabel: `${formatBnDateMedium(s)} থেকে ${formatBnDateMedium(e)}`,
        subLabel: `${formatBnDateMedium(s)} – ${formatBnDateMedium(e)}`,
      };
    }

    if (rangeMode === 'monthly') {
      const s = new Date(base.getFullYear(), base.getMonth(), 1, 0, 0, 0, 0);
      const e = new Date(base.getFullYear(), base.getMonth() + 1, 0, 23, 59, 59, 999);
      return {
        start: s,
        end: e,
        titleLabel: formatBnMonthYear(base.getFullYear(), base.getMonth()),
        subLabel: `${formatBnDateMedium(s)} – ${formatBnDateMedium(e)}`,
      };
    }

    // custom
    const s = new Date(`${customFrom}T00:00:00`);
    const e = new Date(`${customTo}T23:59:59`);
    return {
      start: s,
      end: e,
      titleLabel: `${formatBnDateMedium(s)} থেকে ${formatBnDateMedium(e)}`,
      subLabel: 'কাস্টম তারিখ রেঞ্জ',
    };
  }, [rangeMode, anchorDate, customFrom, customTo]);

  function stepDate(dir: -1 | 1) {
    const next = new Date(anchorDate);
    if (rangeMode === 'today' || rangeMode === 'daily') {
      setRangeMode('daily');
      next.setDate(next.getDate() + dir);
    } else if (rangeMode === 'weekly') {
      next.setDate(next.getDate() + dir * 7);
    } else if (rangeMode === 'monthly') {
      next.setMonth(next.getMonth() + dir);
    }
    setAnchorDate(next);
  }

  const periodSales = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.sales.filter((s) => {
      const d = new Date(s.saleDate);
      if (d < start || d > end) return false;
      if (q) {
        const matchBill = String(s.billNo).includes(q) || toBnDigits(s.billNo).includes(q);
        const matchCust = (s.customerName || '').toLowerCase().includes(q);
        const matchProd = s.items.some((i) => i.productName.toLowerCase().includes(q));
        if (!matchBill && !matchCust && !matchProd) return false;
      }
      return true;
    });
  }, [data.sales, start, end, search]);

  const summary = useMemo(() => {
    let total = 0;
    let cash = 0;
    let cashCount = 0;
    let due = 0;
    let dueCount = 0;
    let profit = 0;

    for (const s of periodSales) {
      total += s.subtotal;
      profit += s.profit;
      if (s.paymentType === 'cash') {
        cash += s.subtotal;
        cashCount++;
      } else {
        due += s.subtotal;
        dueCount++;
      }
    }
    return { total, count: periodSales.length, cash, cashCount, due, dueCount, profit };
  }, [periodSales]);

  const visibleSales = useMemo(() => {
    if (payFilter === 'all') return periodSales;
    return periodSales.filter((s) => s.paymentType === payFilter);
  }, [periodSales, payFilter]);

  const groupedByDate = useMemo(() => {
    const map = new Map<string, Sale[]>();
    for (const s of visibleSales) {
      const key = toISODateLocal(new Date(s.saleDate));
      const arr = map.get(key) || [];
      arr.push(s);
      map.set(key, arr);
    }
    return Array.from(map.entries());
  }, [visibleSales]);

  const todayISO = toISODateLocal(new Date());

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Filter Bar */}
      <div className="filter-bar">
        <div className="segmented">
          {(
            [
              ['today', 'আজ'],
              ['daily', 'দৈনিক'],
              ['weekly', 'সাপ্তাহিক'],
              ['monthly', 'মাসিক'],
              ['custom', 'কাস্টম'],
            ] as [RangeMode, string][]
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              className={`seg-btn ${rangeMode === key ? 'active' : ''}`}
              onClick={() => {
                setRangeMode(key);
                if (key === 'today') setAnchorDate(new Date());
              }}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="segmented">
          <button
            type="button"
            className={`seg-btn ${payFilter === 'all' ? 'active' : ''}`}
            onClick={() => setPayFilter('all')}
          >
            সব
          </button>
          <button
            type="button"
            className={`seg-btn ${payFilter === 'cash' ? 'active' : ''}`}
            onClick={() => setPayFilter('cash')}
          >
            নগদ
          </button>
          <button
            type="button"
            className={`seg-btn ${payFilter === 'due' ? 'active-brand' : ''}`}
            onClick={() => setPayFilter('due')}
          >
            বাকি
          </button>
        </div>

        <div className="input-icon-wrap" style={{ flex: '1 1 220px' }}>
          <Search size={16} className="input-icon-left" />
          <input
            className="input"
            placeholder="ক্রেতা, পণ্য বা বিল নম্বর"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {/* Date Navigator or Custom Picker */}
      {rangeMode === 'custom' ? (
        <div className="date-nav-bar" style={{ flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            <span style={{ fontSize: 13.5, fontWeight: 600 }}>শুরু:</span>
            <input
              type="date"
              className="input"
              style={{ width: 170 }}
              value={customFrom}
              onChange={(e) => setCustomFrom(e.target.value)}
            />
            <span style={{ fontSize: 13.5, fontWeight: 600 }}>শেষ:</span>
            <input
              type="date"
              className="input"
              style={{ width: 170 }}
              value={customTo}
              onChange={(e) => setCustomTo(e.target.value)}
            />
          </div>
          <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>{titleLabel}</span>
        </div>
      ) : (
        <div className="date-nav-bar">
          <button className="btn-icon" onClick={() => stepDate(-1)} aria-label="আগের সময়">
            <ChevronLeft size={17} />
          </button>
          <div className="date-nav-center">
            <strong>{titleLabel}</strong>
            {subLabel && <span>{subLabel}</span>}
          </div>
          <button className="btn-icon" onClick={() => stepDate(1)} aria-label="পরের সময়">
            <ChevronRight size={17} />
          </button>
        </div>
      )}

      {/* 4 Summary KPI Cards */}
      <div className="kpi-grid-4">
        <div
          className={`kpi-card clickable ${payFilter === 'all' ? 'selected' : ''}`}
          onClick={() => setPayFilter('all')}
        >
          <div className="kpi-top">
            <span className="kpi-label">মোট বিক্রি</span>
            <span className="kpi-icon orange">
              <ShoppingCart size={17} />
            </span>
          </div>
          <div className="kpi-value">{formatTaka(summary.total)}</div>
          <div className="kpi-sub">{toBnDigits(summary.count)}টি বিল</div>
        </div>

        <div
          className={`kpi-card clickable ${payFilter === 'cash' ? 'selected' : ''}`}
          onClick={() => setPayFilter('cash')}
        >
          <div className="kpi-top">
            <span className="kpi-label">নগদ বিক্রি</span>
            <span className="kpi-icon green">
              <Banknote size={17} />
            </span>
          </div>
          <div className="kpi-value">{formatTaka(summary.cash)}</div>
          <div className="kpi-sub">{toBnDigits(summary.cashCount)}টি বিল</div>
        </div>

        <div
          className={`kpi-card clickable ${payFilter === 'due' ? 'selected' : ''}`}
          onClick={() => setPayFilter('due')}
        >
          <div className="kpi-top">
            <span className="kpi-label">বাকি বিক্রি</span>
            <span className="kpi-icon amber">
              <Users size={17} />
            </span>
          </div>
          <div className="kpi-value">{formatTaka(summary.due)}</div>
          <div className="kpi-sub">{toBnDigits(summary.dueCount)}টি বিল</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">মুনাফা</span>
            <span className="kpi-icon">
              <TrendingUp size={17} />
            </span>
          </div>
          <div className="kpi-value">{formatTaka(summary.profit)}</div>
          <div className="kpi-sub">বিক্রি – কেনা দাম</div>
        </div>
      </div>

      {/* Grouped Bills */}
      {groupedByDate.length === 0 ? (
        <div className="card card-pad" style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
          এই সময়ে কোনো বিক্রি পাওয়া যায়নি।
        </div>
      ) : (
        groupedByDate.map(([dateKey, sales]) => {
          const daySum = sales.reduce((acc, s) => acc + s.subtotal, 0);
          const isToday = dateKey === todayISO;
          return (
            <div key={dateKey} className="card" style={{ overflow: 'hidden' }}>
              <div className="bill-group-header">
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <span>{formatBnDateFull(`${dateKey}T12:00:00`)}</span>
                  {isToday && <span className="pill pill-brand">আজ</span>}
                </div>
                <span style={{ color: 'var(--text-secondary)' }}>
                  {toBnDigits(sales.length)}টি বিল · {formatTaka(daySum)}
                </span>
              </div>

              {sales.map((sale) => {
                const isOpen = expandedId === sale.id;
                const customer = sale.customerId
                  ? data.customers.find((c) => c.id === sale.customerId) || null
                  : null;

                return (
                  <div key={sale.id} className="bill-row">
                    <button
                      type="button"
                      className="bill-row-head"
                      onClick={() => setExpandedId(isOpen ? null : sale.id)}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                        <div className={`bill-icon ${sale.paymentType}`}>
                          {sale.paymentType === 'cash' ? (
                            <Banknote size={17} />
                          ) : (
                            <Users size={17} />
                          )}
                        </div>
                        <div style={{ minWidth: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                            <strong style={{ fontSize: 15 }}>
                              বিল #{toBnDigits(sale.billNo)}
                            </strong>
                            <span
                              className={`pill ${
                                sale.paymentType === 'cash' ? 'pill-green' : 'pill-amber'
                              }`}
                            >
                              {sale.paymentType === 'cash' ? 'নগদ' : 'বাকি'}
                            </span>
                            {sale.customerName && (
                              <span style={{ fontSize: 13, color: 'var(--text-secondary)' }}>
                                · {sale.customerName}
                              </span>
                            )}
                          </div>
                          <div
                            style={{
                              fontSize: 12.5,
                              color: 'var(--text-muted)',
                              marginTop: 2,
                            }}
                          >
                            {sale.items
                              .map((i) => `${i.productName} ×${toBnDigits(i.qty)}`)
                              .join(', ')}
                          </div>
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
                        <strong style={{ fontSize: 15.5 }}>{formatTaka(sale.subtotal)}</strong>
                        {isOpen ? (
                          <ChevronUp size={17} style={{ color: 'var(--text-muted)' }} />
                        ) : (
                          <ChevronDown size={17} style={{ color: 'var(--text-muted)' }} />
                        )}
                      </div>
                    </button>

                    {isOpen && (
                      <div className="bill-expand">
                        {sale.items.map((item) => (
                          <div
                            key={item.id}
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              fontSize: 13.5,
                            }}
                          >
                            <span>{item.productName}</span>
                            <span style={{ color: 'var(--text-secondary)' }}>
                              {toBnDigits(item.qty)} × {formatTaka(item.sellPrice)} ={' '}
                              <strong style={{ color: 'var(--text)' }}>
                                {formatTaka(item.lineTotal)}
                              </strong>
                            </span>
                          </div>
                        ))}

                        <div
                          style={{
                            borderTop: '1px solid var(--border)',
                            paddingTop: 8,
                            marginTop: 4,
                            display: 'flex',
                            flexDirection: 'column',
                            gap: 4,
                          }}
                        >
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontWeight: 700 }}>
                            <span>মোট</span>
                            <span>{formatTaka(sale.subtotal)}</span>
                          </div>
                          <div
                            style={{
                              display: 'flex',
                              justifyContent: 'space-between',
                              fontSize: 13,
                              color: 'var(--text-secondary)',
                            }}
                          >
                            <span>মুনাফা</span>
                            <span style={{ color: 'var(--green)', fontWeight: 600 }}>
                              {formatTaka(sale.profit)}
                            </span>
                          </div>
                          {sale.paymentType === 'due' && (
                            <div
                              style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                fontSize: 13.5,
                                marginTop: 2,
                              }}
                            >
                              <span style={{ color: 'var(--text-secondary)' }}>এখনও বাকি</span>
                              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                                <strong style={{ color: 'var(--amber)' }}>
                                  {formatTaka(sale.dueAmount)}
                                </strong>
                                {customer && customer.currentDue > 0 && (
                                  <button
                                    type="button"
                                    className="btn btn-whatsapp btn-xs"
                                    onClick={() => onOpenReminder(customer)}
                                  >
                                    <MessageCircle size={13} />
                                    বকেয়া মেসেজ
                                  </button>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          );
        })
      )}
    </div>
  );
}
