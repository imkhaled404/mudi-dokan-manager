'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  Printer,
  ShoppingCart,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import type { BootstrapData } from '@/lib/types';
import {
  daysOverdue,
  downloadCsv,
  formatBnDateMedium,
  formatTaka,
  toBnDigits,
  toISODateLocal,
} from '@/lib/format';

interface ReportsViewProps {
  data: BootstrapData;
}

type ReportRange = 'daily' | 'weekly' | 'monthly' | 'this_month' | 'custom' | 'all';

export default function ReportsView({ data }: ReportsViewProps) {
  const [range, setRange] = useState<ReportRange>('weekly');
  const [agingTab, setAgingTab] = useState<'customer' | 'supplier'>('customer');
  const [customFrom, setCustomFrom] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 14);
    return toISODateLocal(d);
  });
  const [customTo, setCustomTo] = useState(() => toISODateLocal(new Date()));

  const { start, end, periodLabel } = useMemo(() => {
    const now = new Date();
    const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

    if (range === 'daily') {
      const s = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
      return { start: s, end: endOfToday, periodLabel: `দৈনিক: ${formatBnDateMedium(s)}` };
    }
    if (range === 'weekly') {
      const s = new Date(now);
      s.setDate(now.getDate() - 6);
      s.setHours(0, 0, 0, 0);
      return {
        start: s,
        end: endOfToday,
        periodLabel: `সাপ্তাহিক: ${formatBnDateMedium(s)} থেকে ${formatBnDateMedium(endOfToday)}`,
      };
    }
    if (range === 'monthly') {
      const s = new Date(now);
      s.setDate(now.getDate() - 29);
      s.setHours(0, 0, 0, 0);
      return {
        start: s,
        end: endOfToday,
        periodLabel: `গত ৩০ দিন: ${formatBnDateMedium(s)} থেকে ${formatBnDateMedium(endOfToday)}`,
      };
    }
    if (range === 'this_month') {
      const s = new Date(now.getFullYear(), now.getMonth(), 1, 0, 0, 0, 0);
      return {
        start: s,
        end: endOfToday,
        periodLabel: `এই মাস: ${formatBnDateMedium(s)} থেকে ${formatBnDateMedium(endOfToday)}`,
      };
    }
    if (range === 'custom') {
      const s = new Date(`${customFrom}T00:00:00`);
      const e = new Date(`${customTo}T23:59:59`);
      return {
        start: s,
        end: e,
        periodLabel: `কাস্টম: ${formatBnDateMedium(s)} থেকে ${formatBnDateMedium(e)}`,
      };
    }
    return { start: new Date(2000, 0, 1), end: endOfToday, periodLabel: 'সব সময়ের সম্পূর্ণ রিপোর্ট' };
  }, [range, customFrom, customTo]);

  const report = useMemo(() => {
    const inRange = (iso: string) => {
      const d = new Date(iso);
      return d >= start && d <= end;
    };

    const sales = data.sales.filter((s) => inRange(s.saleDate));
    const totalSales = sales.reduce((a, s) => a + s.subtotal, 0);
    const totalCogs = sales.reduce((a, s) => a + s.totalCost, 0);
    const grossProfit = totalSales - totalCogs;
    const cashSales = sales
      .filter((s) => s.paymentType === 'cash')
      .reduce((a, s) => a + s.subtotal, 0);

    const expenses = data.expenses.filter((e) => inRange(e.expenseDate));
    const shopExpenses = expenses
      .filter((e) => e.scope === 'shop')
      .reduce((a, e) => a + e.amount, 0);
    const personalExpenses = expenses
      .filter((e) => e.scope === 'personal')
      .reduce((a, e) => a + e.amount, 0);

    const netShopProfit = grossProfit - shopExpenses;
    const afterPersonal = netShopProfit - personalExpenses;

    const dueCollected = data.customerTransactions
      .filter((t) => t.type === 'payment' && inRange(t.txDate))
      .reduce((a, t) => a + t.amount, 0);

    const supplierPaid = data.supplierTransactions
      .filter((t) => t.type === 'payment' && inRange(t.txDate))
      .reduce((a, t) => a + t.amount, 0);

    const totalExpPaid = shopExpenses + personalExpenses;
    const netCash = cashSales + dueCollected - supplierPaid - totalExpPaid;

    // Top selling products
    const prodMap = new Map<
      string,
      { name: string; unit: string; qty: number; revenue: number; profit: number }
    >();
    for (const s of sales) {
      for (const item of s.items) {
        const cur = prodMap.get(item.productName) || {
          name: item.productName,
          unit: item.unit,
          qty: 0,
          revenue: 0,
          profit: 0,
        };
        cur.qty += item.qty;
        cur.revenue += item.lineTotal;
        cur.profit += (item.sellPrice - item.costPrice) * item.qty;
        prodMap.set(item.productName, cur);
      }
    }
    const topProducts = Array.from(prodMap.values())
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 8);

    return {
      totalSales,
      totalCogs,
      grossProfit,
      shopExpenses,
      netShopProfit,
      personalExpenses,
      afterPersonal,
      cashSales,
      dueCollected,
      supplierPaid,
      totalExpPaid,
      netCash,
      topProducts,
    };
  }, [data, start, end]);

  const aging = useMemo(() => {
    const buckets = { over30: 0, d1to30: 0, next7: 0, after7: 0 };
    const entries =
      agingTab === 'customer'
        ? data.customers
            .filter((c) => c.currentDue > 0)
            .map((c) => ({ name: c.name, amount: c.currentDue, dueDate: c.dueDate }))
        : data.suppliers
            .filter((s) => s.currentBalance > 0)
            .map((s) => ({ name: s.name, amount: s.currentBalance, dueDate: s.dueDate }));

    for (const item of entries) {
      const ov = daysOverdue(item.dueDate);
      if (ov > 30) buckets.over30 += item.amount;
      else if (ov >= 1) buckets.d1to30 += item.amount;
      else if (ov >= -7) buckets.next7 += item.amount;
      else buckets.after7 += item.amount;
    }
    return { buckets, entries };
  }, [agingTab, data.customers, data.suppliers]);

  function exportReportCsv() {
    downloadCsv(
      `mudi-report-${toISODateLocal(new Date())}.csv`,
      ['বিবরণ', 'পরিমাণ (৳)'],
      [
        ['রিপোর্টের সময়কাল', periodLabel],
        ['মোট বিক্রি', report.totalSales],
        ['বিক্রিত পণ্যের ক্রয়মূল্য', -report.totalCogs],
        ['মোট মুনাফা', report.grossProfit],
        ['দোকানের খরচ', -report.shopExpenses],
        ['নিট মুনাফা (দোকান)', report.netShopProfit],
        ['ব্যক্তিগত খরচ', -report.personalExpenses],
        ['ব্যক্তিগত খরচের পর অবশিষ্ট', report.afterPersonal],
        ['নগদ বিক্রি', report.cashSales],
        ['বাকি আদায়', report.dueCollected],
        ['সরবরাহকারীকে পরিশোধ', -report.supplierPaid],
        ['খরচ বাবদ পরিশোধ', -report.totalExpPaid],
        ['নিট নগদ প্রবাহ', report.netCash],
      ]
    );
  }

  function exportAgingCsv() {
    downloadCsv(
      `mudi-aging-${agingTab}-${toISODateLocal(new Date())}.csv`,
      ['নাম', 'বাকি পরিমাণ (৳)', 'পরিশোধের তারিখ'],
      aging.entries.map((e) => [e.name, e.amount, e.dueDate || '—'])
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
      {/* Time Range Tabs */}
      <div
        className="no-print"
        style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}
      >
        <div className="segmented" style={{ flexWrap: 'wrap' }}>
          {(
            [
              ['daily', 'দৈনিক'],
              ['weekly', 'সাপ্তাহিক'],
              ['monthly', 'মাসিক'],
              ['this_month', 'এই মাস'],
              ['custom', 'কাস্টম'],
              ['all', 'সব সময়'],
            ] as [ReportRange, string][]
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              className={`seg-btn ${range === k ? 'active' : ''}`}
              onClick={() => setRange(k)}
            >
              {label}
            </button>
          ))}
        </div>

        {range === 'custom' && (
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

      {/* Period Header & Export */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          flexWrap: 'wrap',
        }}
      >
        <div>
          <span style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>রিপোর্টের সময়কাল</span>
          <h2 style={{ fontSize: 18, fontWeight: 700 }}>{periodLabel}</h2>
        </div>
        <div className="no-print" style={{ display: 'flex', gap: 8 }}>
          <button className="btn btn-outline btn-sm" onClick={exportReportCsv}>
            <Download size={15} />
            CSV
          </button>
          <button className="btn btn-outline btn-sm" onClick={() => window.print()}>
            <Printer size={15} />
            প্রিন্ট
          </button>
        </div>
      </div>

      {/* 4 KPI Cards */}
      <div className="kpi-grid-4">
        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">বিক্রি</span>
            <span className="kpi-icon orange">
              <ShoppingCart size={17} />
            </span>
          </div>
          <div className="kpi-value">{formatTaka(report.totalSales)}</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">মোট মুনাফা</span>
            <span className="kpi-icon orange">
              <TrendingUp size={17} />
            </span>
          </div>
          <div className="kpi-value">{formatTaka(report.grossProfit)}</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">নিট মুনাফা (দোকান)</span>
            <span className="kpi-icon orange">
              <BarChart3 size={17} />
            </span>
          </div>
          <div className={`kpi-value ${report.netShopProfit < 0 ? 'red' : ''}`}>
            {formatTaka(report.netShopProfit)}
          </div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">ব্যক্তিগত খরচের পর অবশিষ্ট</span>
            <span className="kpi-icon orange">
              <Wallet size={17} />
            </span>
          </div>
          <div className={`kpi-value ${report.afterPersonal < 0 ? 'red' : 'green'}`}>
            {formatTaka(report.afterPersonal)}
          </div>
        </div>
      </div>

      {/* P&L and Cash Flow Panels */}
      <div className="reports-split">
        <div className="card card-pad">
          <h3 style={{ fontSize: 16.5, fontWeight: 700, marginBottom: 10 }}>লাভ-ক্ষতির হিসাব</h3>
          <div className="statement-row">
            <span style={{ color: 'var(--text-secondary)' }}>বিক্রি</span>
            <strong>{formatTaka(report.totalSales)}</strong>
          </div>
          <div className="statement-row">
            <span style={{ color: 'var(--text-secondary)' }}>বিক্রিত পণ্যের ক্রয়মূল্য</span>
            <span style={{ color: 'var(--red)', fontWeight: 600 }}>
              {formatTaka(-report.totalCogs)}
            </span>
          </div>
          <div className="statement-row bold">
            <span>মোট মুনাফা</span>
            <span>{formatTaka(report.grossProfit)}</span>
          </div>
          <div className="statement-row">
            <span style={{ color: 'var(--text-secondary)' }}>দোকানের খরচ</span>
            <span style={{ color: 'var(--red)', fontWeight: 600 }}>
              {formatTaka(-report.shopExpenses)}
            </span>
          </div>
          <div className="statement-row bold">
            <span>নিট মুনাফা (দোকান)</span>
            <span>{formatTaka(report.netShopProfit)}</span>
          </div>
          <div className="statement-row">
            <span style={{ color: 'var(--text-secondary)' }}>আপনার ব্যক্তিগত খরচ</span>
            <span style={{ color: 'var(--red)', fontWeight: 600 }}>
              {formatTaka(-report.personalExpenses)}
            </span>
          </div>
          <div className="statement-row bold">
            <span>ব্যক্তিগত খরচের পর অবশিষ্ট</span>
            <span style={{ color: report.afterPersonal < 0 ? 'var(--red)' : 'var(--green)' }}>
              {formatTaka(report.afterPersonal)}
            </span>
          </div>
        </div>

        <div className="card card-pad">
          <h3 style={{ fontSize: 16.5, fontWeight: 700, marginBottom: 10 }}>নগদ প্রবাহ</h3>
          <div className="statement-row">
            <span style={{ color: 'var(--text-secondary)' }}>নগদ বিক্রি</span>
            <strong>{formatTaka(report.cashSales)}</strong>
          </div>
          <div className="statement-row">
            <span style={{ color: 'var(--text-secondary)' }}>বাকি আদায়</span>
            <strong>{formatTaka(report.dueCollected)}</strong>
          </div>
          <div className="statement-row">
            <span style={{ color: 'var(--text-secondary)' }}>সরবরাহকারীকে পরিশোধ</span>
            <span style={{ color: 'var(--red)', fontWeight: 600 }}>
              {formatTaka(-report.supplierPaid)}
            </span>
          </div>
          <div className="statement-row">
            <span style={{ color: 'var(--text-secondary)' }}>খরচ বাবদ পরিশোধ</span>
            <span style={{ color: 'var(--red)', fontWeight: 600 }}>
              {formatTaka(-report.totalExpPaid)}
            </span>
          </div>
          <div className="statement-row bold">
            <span>নিট নগদ</span>
            <span style={{ color: report.netCash < 0 ? 'var(--red)' : 'var(--text)' }}>
              {formatTaka(report.netCash)}
            </span>
          </div>
          <p style={{ fontSize: 12.5, color: 'var(--text-muted)', marginTop: 12 }}>
            বাকিতে বিক্রি মুনাফায় ধরা হয়, কিন্তু ক্রেতা পরিশোধ না করা পর্যন্ত তা নগদ নয়।
          </p>
        </div>
      </div>

      {/* Aging Analysis */}
      <div className="card card-pad" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 12,
            flexWrap: 'wrap',
          }}
        >
          <div>
            <h3 style={{ fontSize: 16.5, fontWeight: 700 }}>বাকির সময়সূচি ও বয়স-বিশ্লেষণ</h3>
            <p style={{ fontSize: 12.5, color: 'var(--text-muted)' }}>
              আজকের তারিখ অনুযায়ী হিসাব। উপরের সময়ের ফিল্টার এখানে লাগে না।
            </p>
          </div>
          <div className="no-print" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div className="segmented">
              <button
                type="button"
                className={`seg-btn ${agingTab === 'customer' ? 'active' : ''}`}
                onClick={() => setAgingTab('customer')}
              >
                ক্রেতার বাকি
              </button>
              <button
                type="button"
                className={`seg-btn ${agingTab === 'supplier' ? 'active' : ''}`}
                onClick={() => setAgingTab('supplier')}
              >
                সরবরাহকারীর পাওনা
              </button>
            </div>
            <button className="btn btn-outline btn-sm" onClick={exportAgingCsv}>
              <Download size={14} />
              CSV
            </button>
          </div>
        </div>

        <div className="kpi-grid-4">
          <div className="kpi-card">
            <div className="kpi-top">
              <span className="kpi-label">৩০ দিনের বেশি দেরি</span>
              <span className="kpi-icon red">
                <AlertTriangle size={16} />
              </span>
            </div>
            <div className="kpi-value red">{formatTaka(aging.buckets.over30)}</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-top">
              <span className="kpi-label">১–৩০ দিন দেরি</span>
              <span className="kpi-icon red">
                <Clock size={16} />
              </span>
            </div>
            <div className="kpi-value red">{formatTaka(aging.buckets.d1to30)}</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-top">
              <span className="kpi-label">আগামী ৭ দিনে</span>
              <span className="kpi-icon">
                <Calendar size={16} />
              </span>
            </div>
            <div className="kpi-value">{formatTaka(aging.buckets.next7)}</div>
          </div>
          <div className="kpi-card">
            <div className="kpi-top">
              <span className="kpi-label">৭ দিনের পরে</span>
              <span className="kpi-icon green">
                <CheckCircle2 size={16} />
              </span>
            </div>
            <div className="kpi-value">{formatTaka(aging.buckets.after7)}</div>
          </div>
        </div>
      </div>

      {/* Top Selling Products */}
      <div className="card" style={{ overflow: 'hidden' }}>
        <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border)' }}>
          <h3 style={{ fontSize: 16.5, fontWeight: 700 }}>সবচেয়ে বেশি বিক্রি হওয়া পণ্য</h3>
        </div>
        <div className="table-wrap">
          <table className="data-table mobile-cards">
            <thead>
              <tr>
                <th>পণ্য</th>
                <th className="text-right">বিক্রিত পরিমাণ</th>
                <th className="text-right">মোট বিক্রি</th>
                <th className="text-right">মোট মুনাফা</th>
              </tr>
            </thead>
            <tbody>
              {report.topProducts.length === 0 ? (
                <tr>
                  <td colSpan={4} style={{ textAlign: 'center', color: 'var(--text-muted)', padding: 24 }}>
                    এই সময়ে কোনো বিক্রি নেই।
                  </td>
                </tr>
              ) : (
                report.topProducts.map((p) => (
                  <tr key={p.name}>
                    <td data-primary="true" style={{ fontWeight: 700 }}>{p.name}</td>
                    <td data-label="বিক্রিত পরিমাণ" className="text-right">
                      {toBnDigits(p.qty)} {p.unit}
                    </td>
                    <td data-label="মোট বিক্রি" className="text-right" style={{ fontWeight: 600 }}>
                      {formatTaka(p.revenue)}
                    </td>
                    <td
                      data-label="মোট মুনাফা"
                      className="text-right"
                      style={{ color: 'var(--green)', fontWeight: 700 }}
                    >
                      {formatTaka(p.profit)}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
