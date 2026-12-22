'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Banknote,
  BarChart3,
  MessageCircle,
  TrendingUp,
  Truck,
  Users,
} from 'lucide-react';
import type { BootstrapData, Customer } from '@/lib/types';
import {
  BN_WEEKDAYS_SHORT,
  daysOverdue,
  formatBnDateShort,
  formatBnNumber,
  formatTaka,
  getGreetingBn,
  toBnDigits,
  toISODateLocal,
} from '@/lib/format';

interface OverviewViewProps {
  data: BootstrapData;
  onNavigate: (tab: string) => void;
  onOpenReminder: (customer: Customer) => void;
}

export default function OverviewView({
  data,
  onNavigate,
  onOpenReminder,
}: OverviewViewProps) {
  const [hoveredDay, setHoveredDay] = useState<number | null>(null);

  const metrics = useMemo(() => {
    const today = new Date();
    const todayISO = toISODateLocal(today);
    const yest = new Date(today);
    yest.setDate(today.getDate() - 1);
    const yestISO = toISODateLocal(yest);

    const sevenDaysAgo = new Date(today);
    sevenDaysAgo.setDate(today.getDate() - 6);
    sevenDaysAgo.setHours(0, 0, 0, 0);

    let todaySales = 0;
    let yestSales = 0;
    let last7ProfitGross = 0;

    for (const s of data.sales) {
      const d = new Date(s.saleDate);
      const iso = toISODateLocal(d);
      if (iso === todayISO) todaySales += s.subtotal;
      if (iso === yestISO) yestSales += s.subtotal;
      if (d >= sevenDaysAgo) last7ProfitGross += s.profit;
    }

    let last7ShopExp = 0;
    for (const e of data.expenses) {
      const d = new Date(e.expenseDate);
      if (e.scope === 'shop' && d >= sevenDaysAgo) {
        last7ShopExp += e.amount;
      }
    }

    const last7NetProfit = last7ProfitGross - last7ShopExp;
    const vsYestPct =
      yestSales > 0 ? Math.round(((todaySales - yestSales) / yestSales) * 100) : todaySales > 0 ? 100 : 0;

    const lowStockProducts = data.products.filter((p) => p.stock <= p.alertThreshold);
    const dueCustomers = data.customers.filter((c) => c.currentDue > 0);
    const overdueCustomers = dueCustomers.filter((c) => daysOverdue(c.dueDate) > 0);
    const totalCustomerDue = dueCustomers.reduce((acc, c) => acc + c.currentDue, 0);
    const overdueCustomerAmount = overdueCustomers.reduce((acc, c) => acc + c.currentDue, 0);

    const payableSuppliers = data.suppliers.filter((s) => s.currentBalance > 0);
    const overdueSuppliers = payableSuppliers.filter((s) => daysOverdue(s.dueDate) > 0);
    const totalSupplierDue = payableSuppliers.reduce((acc, s) => acc + s.currentBalance, 0);
    const overdueSupplierAmount = overdueSuppliers.reduce((acc, s) => acc + s.currentBalance, 0);

    // 7-day chart buckets
    const days: Array<{ label: string; iso: string; sales: number; expenses: number }> = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const iso = toISODateLocal(d);
      days.push({
        label: BN_WEEKDAYS_SHORT[d.getDay()],
        iso,
        sales: 0,
        expenses: 0,
      });
    }
    const dayMap = new Map(days.map((d) => [d.iso, d]));
    for (const s of data.sales) {
      const b = dayMap.get(toISODateLocal(new Date(s.saleDate)));
      if (b) b.sales += s.subtotal;
    }
    for (const e of data.expenses) {
      const b = dayMap.get(toISODateLocal(new Date(e.expenseDate)));
      if (b) b.expenses += e.amount;
    }
    const maxBar = Math.max(100, ...days.map((d) => Math.max(d.sales, d.expenses)));

    return {
      todaySales,
      vsYestPct,
      last7NetProfit,
      lowStockProducts,
      dueCustomers,
      overdueCustomers,
      totalCustomerDue,
      overdueCustomerAmount,
      payableSuppliers,
      overdueSuppliers,
      totalSupplierDue,
      overdueSupplierAmount,
      days,
      maxBar,
    };
  }, [data]);

  const ownerFirst = data.profile.ownerName.split(/\s+/)[0] || data.profile.ownerName;
  const attentionCount =
    (metrics.lowStockProducts.length > 0 ? 1 : 0) +
    (metrics.totalCustomerDue > 0 ? 1 : 0) +
    (metrics.totalSupplierDue > 0 ? 1 : 0);

  const topOverdueCustomer = metrics.overdueCustomers[0] || metrics.dueCustomers[0] || null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
      {/* Greeting */}
      <div>
        <h1 style={{ fontSize: 28, fontWeight: 700, letterSpacing: '-0.015em', lineHeight: 1.2 }}>
          {getGreetingBn()}, {ownerFirst}
        </h1>
        <p style={{ color: 'var(--text-secondary)', fontSize: 14.5, marginTop: 4 }}>
          আজ {data.profile.shopName}-এ যা আপনার নজর চায়।
        </p>
      </div>

      {/* Attention Panel */}
      {attentionCount > 0 && (
        <section className="attention-card" aria-label="আপনার নজর দরকার">
          <div className="attention-header">
            <div className="attention-badge-icon">
              <AlertTriangle size={20} />
            </div>
            <div>
              <h3>আপনার নজর দরকার</h3>
              <p>{toBnDigits(attentionCount)}টি বিষয় দেখা দরকার</p>
            </div>
          </div>

          <div className="attention-list">
            {metrics.lowStockProducts.length > 0 && (
              <div className="attention-row">
                <div className="attention-row-left">
                  <div className="attention-row-icon">
                    <AlertTriangle size={17} />
                  </div>
                  <div>
                    <div className="attention-row-title">
                      {toBnDigits(metrics.lowStockProducts.length)}টি পণ্যের স্টক কমে গেছে
                    </div>
                    <div className="attention-row-sub">
                      {metrics.lowStockProducts.map((p) => p.name).join(', ')}
                    </div>
                  </div>
                </div>
                <div className="attention-row-actions">
                  <button
                    className="btn btn-secondary btn-sm"
                    onClick={() => onNavigate('inventory')}
                  >
                    স্টক করুন
                  </button>
                </div>
              </div>
            )}

            {metrics.totalCustomerDue > 0 && (
              <div className="attention-row">
                <div className="attention-row-left">
                  <div className="attention-row-icon">
                    <Users size={17} />
                  </div>
                  <div>
                    <div className="attention-row-title">
                      {formatTaka(metrics.totalCustomerDue)} ক্রেতাদের কাছে পাওনা
                    </div>
                    <div className="attention-row-sub">
                      {toBnDigits(metrics.dueCustomers.length)} জন ক্রেতা বাকিতে ·{' '}
                      {toBnDigits(metrics.overdueCustomers.length)} জনের তারিখ পেরিয়েছে
                    </div>
                  </div>
                </div>
                <div className="attention-row-actions">
                  {topOverdueCustomer && (
                    <button
                      className="btn btn-whatsapp btn-sm"
                      onClick={() => onOpenReminder(topOverdueCustomer)}
                    >
                      <MessageCircle size={15} />
                      বকেয়া মেসেজ
                    </button>
                  )}
                  <button
                    className="btn btn-secondary btn-sm"
                    onClick={() => onNavigate('dues')}
                  >
                    আদায় করুন
                  </button>
                </div>
              </div>
            )}

            {metrics.totalSupplierDue > 0 && (
              <div className="attention-row">
                <div className="attention-row-left">
                  <div className="attention-row-icon">
                    <Truck size={17} />
                  </div>
                  <div>
                    <div className="attention-row-title">
                      {formatTaka(metrics.totalSupplierDue)} সরবরাহকারীদের কাছে দেনা
                    </div>
                    <div className="attention-row-sub">
                      {toBnDigits(metrics.payableSuppliers.length)} জন সরবরাহকারীকে দিতে হবে ·{' '}
                      {toBnDigits(metrics.overdueSuppliers.length)} জনের তারিখ পেরিয়েছে
                    </div>
                  </div>
                </div>
                <div className="attention-row-actions">
                  <button
                    className="btn btn-secondary btn-sm"
                    onClick={() => onNavigate('suppliers')}
                  >
                    পরিশোধ
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>
      )}

      {/* 4 KPI Cards */}
      <section className="kpi-grid-4">
        <div
          className="kpi-card accent clickable"
          onClick={() => onNavigate('sales-list')}
        >
          <div className="kpi-top">
            <span className="kpi-label">আজকের বিক্রি</span>
            <span className="kpi-icon">
              <TrendingUp size={17} />
            </span>
          </div>
          <div className="kpi-value">{formatTaka(metrics.todaySales)}</div>
          <div className="kpi-sub">
            গতকালের চেয়ে {metrics.vsYestPct >= 0 ? '+' : ''}
            {toBnDigits(metrics.vsYestPct)}%
          </div>
        </div>

        <div
          className="kpi-card clickable"
          onClick={() => onNavigate('reports')}
        >
          <div className="kpi-top">
            <span className="kpi-label">গত ৭ দিনের মুনাফা</span>
            <span className="kpi-icon orange">
              <BarChart3 size={17} />
            </span>
          </div>
          <div className="kpi-value">{formatTaka(metrics.last7NetProfit)}</div>
          <div className="kpi-sub">দোকানের খরচ বাদে</div>
        </div>

        <div
          className="kpi-card clickable"
          onClick={() => onNavigate('dues')}
        >
          <div className="kpi-top">
            <span className="kpi-label">ক্রেতার কাছে পাওনা</span>
            <span className="kpi-icon amber">
              <Users size={17} />
            </span>
          </div>
          <div className="kpi-value">{formatTaka(metrics.totalCustomerDue)}</div>
          <div className="kpi-sub">
            {toBnDigits(metrics.dueCustomers.length)} জন বাকিতে ·{' '}
            {formatTaka(metrics.overdueCustomerAmount)} দেরি
          </div>
        </div>

        <div
          className="kpi-card clickable"
          onClick={() => onNavigate('suppliers')}
        >
          <div className="kpi-top">
            <span className="kpi-label">সরবরাহকারীকে দেনা</span>
            <span className="kpi-icon red">
              <Truck size={17} />
            </span>
          </div>
          <div className="kpi-value">{formatTaka(metrics.totalSupplierDue)}</div>
          <div className="kpi-sub">
            {toBnDigits(metrics.payableSuppliers.length)} জনকে দিতে হবে ·{' '}
            {formatTaka(metrics.overdueSupplierAmount)} দেরি
          </div>
        </div>
      </section>

      {/* Chart + Recent Bills */}
      <section className="dash-grid">
        <div className="card card-pad">
          <div className="chart-header">
            <h3>গত ৭ দিন</h3>
            <div className="chart-legend">
              <span>
                <span className="legend-dot" style={{ background: 'var(--brand)' }} />
                বিক্রি
              </span>
              <span>
                <span className="legend-dot" style={{ background: 'var(--border-strong)' }} />
                খরচ
              </span>
            </div>
          </div>

          {hoveredDay !== null && metrics.days[hoveredDay] && (
            <div
              style={{
                fontSize: 12.5,
                color: 'var(--text-secondary)',
                marginBottom: 8,
                display: 'flex',
                gap: 14,
              }}
            >
              <strong>{metrics.days[hoveredDay].label}:</strong>
              <span>বিক্রি {formatTaka(metrics.days[hoveredDay].sales)}</span>
              <span>খরচ {formatTaka(metrics.days[hoveredDay].expenses)}</span>
            </div>
          )}

          <div className="bar-chart">
            {metrics.days.map((day, idx) => {
              const sHeight = Math.max(4, Math.round((day.sales / metrics.maxBar) * 100));
              const eHeight =
                day.expenses > 0 ? Math.max(6, Math.round((day.expenses / metrics.maxBar) * 100)) : 0;
              return (
                <div
                  key={day.iso}
                  className="bar-col"
                  onMouseEnter={() => setHoveredDay(idx)}
                  onMouseLeave={() => setHoveredDay(null)}
                >
                  <div className="bar-pair">
                    <div
                      className="bar-stick sales"
                      style={{ height: `${sHeight}%` }}
                      title={`বিক্রি: ${formatTaka(day.sales)}`}
                    />
                    {eHeight > 0 && (
                      <div
                        className="bar-stick expense"
                        style={{ height: `${eHeight}%` }}
                        title={`খরচ: ${formatTaka(day.expenses)}`}
                      />
                    )}
                  </div>
                  <span className="bar-label">{day.label}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="card card-pad">
          <div className="chart-header" style={{ marginBottom: 12 }}>
            <h3>সাম্প্রতিক বিল</h3>
            <button
              style={{ color: 'var(--brand)', fontSize: 13.5, fontWeight: 600 }}
              onClick={() => onNavigate('reports')}
            >
              রিপোর্ট
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {data.sales.slice(0, 6).map((sale) => (
              <div
                key={sale.id}
                onClick={() => onNavigate('sales-list')}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  padding: '8px 6px',
                  borderBottom: '1px solid var(--border)',
                  cursor: 'pointer',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 11, minWidth: 0 }}>
                  <div className={`bill-icon ${sale.paymentType}`}>
                    {sale.paymentType === 'cash' ? <Banknote size={17} /> : <Users size={17} />}
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        fontSize: 14,
                        fontWeight: 600,
                        whiteSpace: 'nowrap',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                      }}
                    >
                      {sale.items.map((i) => i.productName).join(', ')}
                    </div>
                    <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                      {formatBnDateShort(sale.saleDate)} ·{' '}
                      {sale.paymentType === 'cash'
                        ? 'নগদ'
                        : `বাকি – ${sale.customerName || 'ক্রেতা'}`}
                    </div>
                  </div>
                </div>
                <strong style={{ fontSize: 14.5, flexShrink: 0 }}>
                  {formatTaka(sale.subtotal)}
                </strong>
              </div>
            ))}
            {data.sales.length === 0 && (
              <div style={{ color: 'var(--text-muted)', fontSize: 14, textAlign: 'center', padding: 20 }}>
                এখনও কোনো বিল হয়নি। মোট {formatBnNumber(0)}টি বিল।
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
