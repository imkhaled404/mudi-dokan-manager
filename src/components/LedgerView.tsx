'use client';

import React, { useMemo, useState } from 'react';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Download,
  MessageCircle,
  Printer,
} from 'lucide-react';
import type { BootstrapData, Customer } from '@/lib/types';
import {
  downloadCsv,
  formatBnDateMedium,
  formatBnMonthYear,
  formatTaka,
  toBnDigits,
} from '@/lib/format';

interface LedgerViewProps {
  data: BootstrapData;
  initialMode?: 'supplier' | 'customer';
  initialEntityId?: number | null;
  onBackOverview: () => void;
  onOpenReminder: (customer: Customer) => void;
}

interface LedgerSummaryRow {
  id: number;
  name: string;
  opening: number;
  newDue: number;
  paid: number;
  closing: number;
}

interface LedgerDetailEntry {
  date: string;
  label: string;
  debit: number;
  credit: number;
  balance: number;
}

export default function LedgerView({
  data,
  initialMode = 'supplier',
  initialEntityId = null,
  onBackOverview,
  onOpenReminder,
}: LedgerViewProps) {
  const [mode, setMode] = useState<'supplier' | 'customer'>(initialMode);
  const [selectedId, setSelectedId] = useState<string>(
    initialEntityId ? String(initialEntityId) : 'all'
  );
  const [monthAnchor, setMonthAnchor] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });

  const monthStart = useMemo(
    () => new Date(monthAnchor.year, monthAnchor.month, 1, 0, 0, 0, 0),
    [monthAnchor]
  );
  const monthEnd = useMemo(
    () => new Date(monthAnchor.year, monthAnchor.month + 1, 0, 23, 59, 59, 999),
    [monthAnchor]
  );

  const now = new Date();
  const isCurrentMonth =
    now.getFullYear() === monthAnchor.year && now.getMonth() === monthAnchor.month;

  function stepMonth(dir: -1 | 1) {
    setMonthAnchor((prev) => {
      const d = new Date(prev.year, prev.month + dir, 1);
      return { year: d.getFullYear(), month: d.getMonth() };
    });
  }

  const summaryRows = useMemo<LedgerSummaryRow[]>(() => {
    if (mode === 'supplier') {
      return data.suppliers
        .map((s) => {
          const txs = data.supplierTransactions.filter((t) => t.supplierId === s.id);
          let opening = s.openingBalance;
          let newDue = 0;
          let paid = 0;
          for (const t of txs) {
            const d = new Date(t.txDate);
            if (d < monthStart) {
              opening += t.type === 'purchase' ? t.amount : -t.amount;
            } else if (d <= monthEnd) {
              if (t.type === 'purchase') newDue += t.amount;
              else paid += t.amount;
            }
          }
          const closing = Math.max(0, opening + newDue - paid);
          return { id: s.id, name: s.name, opening: Math.max(0, opening), newDue, paid, closing };
        })
        .sort((a, b) => b.closing - a.closing);
    }

    return data.customers
      .map((c) => {
        const custSales = data.sales.filter(
          (s) => s.customerId === c.id && s.paymentType === 'due'
        );
        const custTxs = data.customerTransactions.filter((t) => t.customerId === c.id);
        let opening = c.openingBalance;
        let newDue = 0;
        let paid = 0;

        for (const s of custSales) {
          const d = new Date(s.saleDate);
          if (d < monthStart) opening += s.subtotal;
          else if (d <= monthEnd) newDue += s.subtotal;
        }
        for (const t of custTxs) {
          const d = new Date(t.txDate);
          if (d < monthStart) {
            opening += t.type === 'manual_due' ? t.amount : -t.amount;
          } else if (d <= monthEnd) {
            if (t.type === 'manual_due') newDue += t.amount;
            else paid += t.amount;
          }
        }
        const closing = Math.max(0, opening + newDue - paid);
        return { id: c.id, name: c.name, opening: Math.max(0, opening), newDue, paid, closing };
      })
      .sort((a, b) => b.closing - a.closing);
  }, [mode, data, monthStart, monthEnd]);

  const selectedDetail = useMemo(() => {
    if (selectedId === 'all') return null;
    const idNum = Number(selectedId);
    const row = summaryRows.find((r) => r.id === idNum);
    if (!row) return null;

    const rawEvents: Array<{ date: string; label: string; debit: number; credit: number }> = [];
    if (mode === 'supplier') {
      const txs = data.supplierTransactions
        .filter((t) => t.supplierId === idNum)
        .filter((t) => {
          const d = new Date(t.txDate);
          return d >= monthStart && d <= monthEnd;
        });
      for (const t of txs) {
        rawEvents.push({
          date: t.txDate,
          label: t.note || (t.type === 'purchase' ? 'মাল ক্রয় (বাকি)' : 'পরিশোধ'),
          debit: t.type === 'purchase' ? t.amount : 0,
          credit: t.type === 'payment' ? t.amount : 0,
        });
      }
    } else {
      const sales = data.sales
        .filter((s) => s.customerId === idNum && s.paymentType === 'due')
        .filter((s) => {
          const d = new Date(s.saleDate);
          return d >= monthStart && d <= monthEnd;
        });
      for (const s of sales) {
        rawEvents.push({
          date: s.saleDate,
          label: `বিল #${toBnDigits(s.billNo)} (${s.items.map((i) => i.productName).join(', ')})`,
          debit: s.subtotal,
          credit: 0,
        });
      }
      const txs = data.customerTransactions
        .filter((t) => t.customerId === idNum)
        .filter((t) => {
          const d = new Date(t.txDate);
          return d >= monthStart && d <= monthEnd;
        });
      for (const t of txs) {
        rawEvents.push({
          date: t.txDate,
          label: t.note || (t.type === 'manual_due' ? 'হাতে লেখা বাকি' : 'বাকি আদায়'),
          debit: t.type === 'manual_due' ? t.amount : 0,
          credit: t.type === 'payment' ? t.amount : 0,
        });
      }
    }

    rawEvents.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    let running = row.opening;
    const entries: LedgerDetailEntry[] = rawEvents.map((ev) => {
      running = Math.max(0, running + ev.debit - ev.credit);
      return { ...ev, balance: running };
    });

    return { row, entries };
  }, [selectedId, summaryRows, mode, data, monthStart, monthEnd]);

  const selectedCustomerObj =
    mode === 'customer' && selectedId !== 'all'
      ? data.customers.find((c) => c.id === Number(selectedId)) || null
      : null;

  const monthTitle = formatBnMonthYear(monthAnchor.year, monthAnchor.month);

  function handleCsv() {
    if (selectedDetail) {
      downloadCsv(
        `hisab-${selectedDetail.row.name}-${monthAnchor.year}-${monthAnchor.month + 1}.csv`,
        ['তারিখ', 'বিবরণ', 'নতুন বাকি', mode === 'supplier' ? 'পরিশোধ' : 'আদায়', 'জের'],
        selectedDetail.entries.map((e) => [
          formatBnDateMedium(e.date),
          e.label,
          e.debit,
          e.credit,
          e.balance,
        ])
      );
    } else {
      downloadCsv(
        `hisab-${mode}-${monthAnchor.year}-${monthAnchor.month + 1}.csv`,
        ['নাম', 'আগের জের', 'নতুন বাকি', mode === 'supplier' ? 'পরিশোধ' : 'আদায়', 'শেষ জের'],
        summaryRows.map((r) => [r.name, r.opening, r.newDue, r.paid, r.closing])
      );
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* Top Controls */}
      <div
        className="no-print"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          flexWrap: 'wrap',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
          <button className="btn btn-outline btn-sm" onClick={onBackOverview}>
            <ChevronLeft size={16} />
            ওভারভিউ
          </button>

          <div className="segmented">
            <button
              type="button"
              className={`seg-btn ${mode === 'supplier' ? 'active' : ''}`}
              onClick={() => {
                setMode('supplier');
                setSelectedId('all');
              }}
            >
              সরবরাহকারী
            </button>
            <button
              type="button"
              className={`seg-btn ${mode === 'customer' ? 'active' : ''}`}
              onClick={() => {
                setMode('customer');
                setSelectedId('all');
              }}
            >
              ক্রেতা
            </button>
          </div>

          <select
            className="select mobile-full-select"
            value={selectedId}
            onChange={(e) => setSelectedId(e.target.value)}
          >
            <option value="all">
              {mode === 'supplier'
                ? 'সব সরবরাহকারী – মাসের সারাংশ'
                : 'সব ক্রেতা – মাসের সারাংশ'}
            </option>
            {(mode === 'supplier' ? data.suppliers : data.customers).map((item) => (
              <option key={item.id} value={item.id}>
                {item.name}
              </option>
            ))}
          </select>
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          {selectedCustomerObj && selectedCustomerObj.currentDue > 0 && (
            <button
              className="btn btn-whatsapp btn-sm"
              onClick={() => onOpenReminder(selectedCustomerObj)}
            >
              <MessageCircle size={15} />
              বকেয়া মেসেজ
            </button>
          )}
          <button className="btn btn-outline btn-sm" onClick={handleCsv}>
            <Download size={15} />
            CSV
          </button>
          <button className="btn btn-outline btn-sm" onClick={() => window.print()}>
            <Printer size={15} />
            প্রিন্ট
          </button>
        </div>
      </div>

      {/* Month Picker Bar */}
      <div className="date-nav-bar no-print">
        <button className="btn-icon" onClick={() => stepMonth(-1)}>
          <ChevronLeft size={17} />
        </button>
        <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontWeight: 700 }}>
          <Calendar size={16} />
          <span>{monthTitle}</span>
        </div>
        <button className="btn-icon" onClick={() => stepMonth(1)}>
          <ChevronRight size={17} />
        </button>
      </div>

      {/* Statement Heading */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
        <div>
          <h2 style={{ fontSize: 20, fontWeight: 700 }}>
            {selectedDetail
              ? `${selectedDetail.row.name} – ${monthTitle}`
              : `${mode === 'supplier' ? 'সব সরবরাহকারী' : 'সব ক্রেতা'} – ${monthTitle}`}
          </h2>
          <p style={{ fontSize: 13, color: 'var(--text-muted)' }}>
            {data.profile.shopName} · হিসাবের খাতা
          </p>
        </div>
        <span className={`pill ${isCurrentMonth ? 'pill-blue' : 'pill-neutral'}`}>
          {isCurrentMonth ? 'চলতি মাস · খোলা' : 'আগের মাস'}
        </span>
      </div>

      {/* Summary OR Individual Statement */}
      {selectedDetail ? (
        <div className="card" style={{ overflow: 'hidden' }}>
          <div
            style={{
              padding: '14px 16px',
              borderBottom: '1px solid var(--border)',
              display: 'grid',
              gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
              gap: 12,
              background: 'var(--surface-subtle)',
            }}
          >
            <div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>আগের জের</div>
              <strong style={{ fontSize: 17 }}>{formatTaka(selectedDetail.row.opening)}</strong>
            </div>
            <div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>নতুন বাকি</div>
              <strong style={{ fontSize: 17 }}>{formatTaka(selectedDetail.row.newDue)}</strong>
            </div>
            <div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                {mode === 'supplier' ? 'পরিশোধ' : 'আদায়'}
              </div>
              <strong style={{ fontSize: 17, color: 'var(--green)' }}>
                {formatTaka(selectedDetail.row.paid)}
              </strong>
            </div>
            <div>
              <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>শেষ জের</div>
              <strong style={{ fontSize: 17, color: 'var(--red)' }}>
                {formatTaka(selectedDetail.row.closing)}
              </strong>
            </div>
          </div>

          <div className="table-wrap">
            <table className="data-table mobile-cards">
              <thead>
                <tr>
                  <th>তারিখ</th>
                  <th>বিবরণ</th>
                  <th className="text-right">নতুন বাকি</th>
                  <th className="text-right">{mode === 'supplier' ? 'পরিশোধ' : 'আদায়'}</th>
                  <th className="text-right">জের</th>
                </tr>
              </thead>
              <tbody>
                {selectedDetail.entries.length === 0 ? (
                  <tr>
                    <td colSpan={5} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 28 }}>
                      এই মাসে কোনো নতুন লেনদেন হয়নি।
                    </td>
                  </tr>
                ) : (
                  selectedDetail.entries.map((e, idx) => (
                    <tr key={idx}>
                      <td data-label="তারিখ">{formatBnDateMedium(e.date)}</td>
                      <td data-primary="true" style={{ fontWeight: 600 }}>{e.label}</td>
                      <td data-label="নতুন বাকি" className="text-right">
                        {e.debit > 0 ? formatTaka(e.debit) : '—'}
                      </td>
                      <td
                        data-label={mode === 'supplier' ? 'পরিশোধ' : 'আদায়'}
                        className="text-right"
                        style={{ color: 'var(--green)', fontWeight: 600 }}
                      >
                        {e.credit > 0 ? formatTaka(e.credit) : '—'}
                      </td>
                      <td data-label="জের" className="text-right" style={{ fontWeight: 700 }}>
                        {formatTaka(e.balance)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="card" style={{ overflow: 'hidden' }}>
          <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border)' }}>
            <h3 style={{ fontSize: 15.5, fontWeight: 700 }}>
              {mode === 'supplier' ? 'সব সরবরাহকারীর হিসাব' : 'সব ক্রেতার হিসাব'} – {monthTitle}
            </h3>
            <p style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
              কারও নামে ট্যাপ করলে তার আলাদা খাতা খুলবে।
            </p>
          </div>
          <div className="table-wrap">
            <table className="data-table mobile-cards">
              <thead>
                <tr>
                  <th>নাম</th>
                  <th className="text-right">আগের জের</th>
                  <th className="text-right">নতুন বাকি</th>
                  <th className="text-right">{mode === 'supplier' ? 'পরিশোধ' : 'আদায়'}</th>
                  <th className="text-right">শেষ জের</th>
                </tr>
              </thead>
              <tbody>
                {summaryRows.map((r) => (
                  <tr
                    key={r.id}
                    style={{ cursor: 'pointer' }}
                    onClick={() => setSelectedId(String(r.id))}
                  >
                    <td data-primary="true" style={{ fontWeight: 700, fontSize: 15 }}>{r.name}</td>
                    <td data-label="আগের জের" className="text-right">{formatTaka(r.opening)}</td>
                    <td data-label="নতুন বাকি" className="text-right">{formatTaka(r.newDue)}</td>
                    <td
                      data-label={mode === 'supplier' ? 'পরিশোধ' : 'আদায়'}
                      className="text-right"
                      style={{ color: 'var(--green)', fontWeight: 600 }}
                    >
                      {formatTaka(r.paid)}
                    </td>
                    <td
                      data-label="শেষ জের"
                      className="text-right"
                      style={{
                        fontWeight: 700,
                        color: r.closing > 0 ? 'var(--red)' : 'var(--green)',
                      }}
                    >
                      {formatTaka(r.closing)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
