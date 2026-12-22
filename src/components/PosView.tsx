'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertCircle,
  Banknote,
  Check,
  ChevronLeft,
  ChevronRight,
  MessageCircle,
  Minus,
  Plus,
  Search,
  ShoppingCart,
  Trash2,
  Users,
} from 'lucide-react';
import type { BootstrapData, Customer, Product } from '@/lib/types';
import { formatTaka, getNextMonday, toBnDigits, toISODateLocal } from '@/lib/format';

interface PosViewProps {
  data: BootstrapData;
  onRefresh: () => Promise<void>;
  onToast: (msg: string, isError?: boolean) => void;
  onOpenReminder: (customer: Customer) => void;
}

interface CartLine {
  product: Product;
  qty: number;
}

const PAGE_SIZE = 12;

export default function PosView({
  data,
  onRefresh,
  onToast,
  onOpenReminder,
}: PosViewProps) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [page, setPage] = useState(1);
  const [cart, setCart] = useState<CartLine[]>([]);
  const [paymentType, setPaymentType] = useState<'cash' | 'due'>('cash');
  const [customerId, setCustomerId] = useState<string>('');
  const [dueDate, setDueDate] = useState<string>(() => toISODateLocal(getNextMonday()));
  const [stockWarning, setStockWarning] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [lastDueCustomerId, setLastDueCustomerId] = useState<number | null>(null);

  const categories = useMemo(() => {
    const set = new Set<string>();
    data.products.forEach((p) => set.add(p.category));
    return Array.from(set);
  }, [data.products]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.products.filter((p) => {
      if (category !== 'all' && p.category !== category) return false;
      if (q && !p.name.toLowerCase().includes(q) && !p.category.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [data.products, search, category]);

  const totalPages = Math.max(1, Math.ceil(filteredProducts.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const visibleProducts = filteredProducts.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const cartTotal = useMemo(
    () => cart.reduce((acc, c) => acc + c.product.sellPrice * c.qty, 0),
    [cart]
  );

  function addToCart(product: Product) {
    setStockWarning('');
    setLastDueCustomerId(null);
    if (product.stock <= 0) {
      setStockWarning(`"${product.name}" এর স্টক শেষ হয়ে গেছে!`);
      return;
    }
    setCart((prev) => {
      const existing = prev.find((c) => c.product.id === product.id);
      if (existing) {
        if (existing.qty + 1 > product.stock) {
          setStockWarning(
            `"${product.name}" স্টকে মাত্র ${toBnDigits(product.stock)} ${product.unit} আছে — এর বেশি বিক্রি করা যাবে না।`
          );
          return prev;
        }
        return prev.map((c) =>
          c.product.id === product.id ? { ...c, qty: c.qty + 1 } : c
        );
      }
      return [...prev, { product, qty: 1 }];
    });
  }

  function updateQty(productId: number, delta: number) {
    setStockWarning('');
    setCart((prev) =>
      prev
        .map((c) => {
          if (c.product.id !== productId) return c;
          const next = c.qty + delta;
          if (next > c.product.stock) {
            setStockWarning(
              `"${c.product.name}" স্টকে মাত্র ${toBnDigits(c.product.stock)} ${c.product.unit} আছে।`
            );
            return c;
          }
          return { ...c, qty: next };
        })
        .filter((c) => c.qty > 0)
    );
  }

  async function completeSale() {
    if (cart.length === 0) return;
    if (paymentType === 'due' && !customerId) {
      setStockWarning('বাকিতে বিক্রির জন্য ক্রেতা নির্বাচন করুন।');
      return;
    }
    setSubmitting(true);
    setStockWarning('');
    try {
      const res = await fetch('/api/sales', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          paymentType,
          customerId: paymentType === 'due' ? Number(customerId) : null,
          dueDate: paymentType === 'due' ? dueDate : null,
          items: cart.map((c) => ({ productId: c.product.id, qty: c.qty })),
        }),
      });
      const result = await res.json();
      if (!res.ok) {
        setStockWarning(result.error || 'বিক্রি সম্পন্ন করা যায়নি।');
        onToast(result.error || 'বিক্রি সম্পন্ন করা যায়নি।', true);
      } else {
        const billedCustomerId = paymentType === 'due' ? Number(customerId) : null;
        setCart([]);
        setLastDueCustomerId(billedCustomerId);
        await onRefresh();
        onToast(
          `বিল #${toBnDigits(result.billNo)} সম্পন্ন হয়েছে (${formatTaka(result.subtotal)})।`
        );
      }
    } finally {
      setSubmitting(false);
    }
  }

  const lastDueCustomer = lastDueCustomerId
    ? data.customers.find((c) => c.id === lastDueCustomerId) || null
    : null;

  return (
    <div className="pos-layout">
      {/* Left: Product Picker */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div className="pos-toolbar">
          <div className="input-icon-wrap" style={{ flex: 1 }}>
            <Search size={17} className="input-icon-left" />
            <input
              id="pos-search-input"
              className="input"
              placeholder="বিলে যোগ করতে পণ্য খুঁজুন"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <select
            className="select"
            style={{ width: 210 }}
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setPage(1);
            }}
          >
            <option value="all">সব ক্যাটাগরি ({toBnDigits(data.products.length)})</option>
            {categories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <div className="pos-grid">
          {visibleProducts.map((p) => {
            const inCart = cart.find((c) => c.product.id === p.id);
            const isLow = p.stock <= p.alertThreshold;
            return (
              <button
                key={p.id}
                type="button"
                className={`pos-product-card ${inCart ? 'in-cart' : ''} ${
                  p.stock <= 0 ? 'out-of-stock' : ''
                }`}
                onClick={() => addToCart(p)}
              >
                <div className="pos-prod-top">
                  <div>
                    <div className="pos-prod-name">{p.name}</div>
                    <div className="pos-prod-cat">{p.category}</div>
                  </div>
                  <span className="pos-prod-plus">
                    {inCart ? (
                      <span className="pill pill-brand">{toBnDigits(inCart.qty)}</span>
                    ) : (
                      <Plus size={18} />
                    )}
                  </span>
                </div>

                <div>
                  <div className="pos-prod-price">{formatTaka(p.sellPrice)}</div>
                  <div className={`pos-prod-stock ${isLow ? 'low' : ''}`}>
                    {toBnDigits(p.stock)} {p.unit} আছে
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {filteredProducts.length === 0 && (
          <div className="card card-pad" style={{ textAlign: 'center', color: 'var(--text-muted)' }}>
            কোনো পণ্য পাওয়া যায়নি।
          </div>
        )}

        {/* Pagination */}
        <div
          className="card"
          style={{
            padding: '10px 14px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: 8,
          }}
        >
          <span style={{ fontSize: 13, color: 'var(--text-muted)' }}>
            মোট {toBnDigits(filteredProducts.length)}টি পণ্যের মধ্যে{' '}
            {filteredProducts.length === 0
              ? '০'
              : `${toBnDigits((safePage - 1) * PAGE_SIZE + 1)}–${toBnDigits(
                  Math.min(safePage * PAGE_SIZE, filteredProducts.length)
                )}`}{' '}
            দেখানো হচ্ছে
          </span>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <button
              className="btn-icon"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
            >
              <ChevronLeft size={16} />
            </button>
            <span
              style={{
                width: 32,
                height: 32,
                borderRadius: 9,
                background: 'var(--brand)',
                color: '#fff',
                fontWeight: 700,
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 13.5,
              }}
            >
              {toBnDigits(safePage)}
            </span>
            <button
              className="btn-icon"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </div>

      {/* Right: Running Bill Cart */}
      <aside className="pos-cart-card">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <ShoppingCart size={18} style={{ color: 'var(--brand)' }} />
            <h3 style={{ fontSize: 16.5, fontWeight: 700 }}>চলমান বিল</h3>
          </div>
          {cart.length > 0 && (
            <button
              style={{ fontSize: 12.5, color: 'var(--red)', display: 'flex', alignItems: 'center', gap: 4 }}
              onClick={() => setCart([])}
            >
              <Trash2 size={14} />
              খালি করুন
            </button>
          )}
        </div>

        {stockWarning && (
          <div
            style={{
              background: 'var(--red-soft)',
              color: 'var(--red)',
              borderRadius: 10,
              padding: '9px 12px',
              fontSize: 13,
              display: 'flex',
              alignItems: 'flex-start',
              gap: 8,
            }}
          >
            <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
            <span>{stockWarning}</span>
          </div>
        )}

        {lastDueCustomer && (
          <div
            style={{
              background: 'var(--green-soft)',
              color: 'var(--green)',
              borderRadius: 10,
              padding: '10px 12px',
              fontSize: 13,
              display: 'flex',
              flexDirection: 'column',
              gap: 8,
            }}
          >
            <strong>বাকিতে বিল সংরক্ষিত হয়েছে!</strong>
            <button
              type="button"
              className="btn btn-whatsapp btn-sm"
              onClick={() => onOpenReminder(lastDueCustomer)}
            >
              <MessageCircle size={15} />
              {lastDueCustomer.name}-কে বকেয়া মেসেজ পাঠান
            </button>
          </div>
        )}

        <div style={{ maxHeight: 320, overflowY: 'auto' }}>
          {cart.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '28px 10px', color: 'var(--text-muted)', fontSize: 13.5 }}>
              বাম পাশ থেকে পণ্যে ট্যাপ করে বিলে যোগ করুন
            </div>
          ) : (
            cart.map((line) => (
              <div key={line.product.id} className="cart-item-row">
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ fontSize: 14, fontWeight: 600 }}>{line.product.name}</div>
                  <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>
                    {formatTaka(line.product.sellPrice)} প্রতিটি
                  </div>
                </div>
                <div className="qty-stepper">
                  <button
                    type="button"
                    className="qty-btn"
                    onClick={() => updateQty(line.product.id, -1)}
                  >
                    <Minus size={13} />
                  </button>
                  <span style={{ minWidth: 22, textAlign: 'center', fontWeight: 700, fontSize: 14 }}>
                    {toBnDigits(line.qty)}
                  </span>
                  <button
                    type="button"
                    className="qty-btn"
                    onClick={() => updateQty(line.product.id, 1)}
                  >
                    <Plus size={13} />
                  </button>
                </div>
                <strong style={{ minWidth: 68, textAlign: 'right', fontSize: 14.5 }}>
                  {formatTaka(line.product.sellPrice * line.qty)}
                </strong>
              </div>
            ))
          )}
        </div>

        <div
          style={{
            display: 'flex',
            alignItems: 'baseline',
            justifyContent: 'space-between',
            paddingTop: 6,
          }}
        >
          <span style={{ color: 'var(--text-secondary)', fontWeight: 600 }}>মোট</span>
          <strong style={{ fontSize: 28, fontWeight: 700, letterSpacing: '-0.02em' }}>
            {formatTaka(cartTotal)}
          </strong>
        </div>

        {/* Cash / Due Toggle */}
        <div className="segmented" style={{ width: '100%' }}>
          <button
            type="button"
            style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
            className={`seg-btn ${paymentType === 'cash' ? 'active' : ''}`}
            onClick={() => setPaymentType('cash')}
          >
            <Banknote size={16} />
            নগদ
          </button>
          <button
            type="button"
            style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}
            className={`seg-btn ${paymentType === 'due' ? 'active' : ''}`}
            onClick={() => setPaymentType('due')}
          >
            <Users size={16} />
            বাকি
          </button>
        </div>

        {paymentType === 'due' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="field">
              <label>ক্রেতা বেছে নিন</label>
              <select
                className="select"
                value={customerId}
                onChange={(e) => setCustomerId(e.target.value)}
              >
                <option value="">-- ক্রেতা নির্বাচন করুন --</option>
                {data.customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} {c.phone ? `(${c.phone})` : ''}
                  </option>
                ))}
              </select>
            </div>
            <div className="field">
              <label>পরিশোধের তারিখ</label>
              <input
                type="date"
                className="input"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </div>
          </div>
        )}

        <button
          id="complete-sale-btn"
          type="button"
          className="btn btn-primary"
          style={{ width: '100%', padding: '12px 16px', fontSize: 15 }}
          disabled={cart.length === 0 || submitting}
          onClick={completeSale}
        >
          <Check size={18} />
          {submitting ? 'সম্পন্ন হচ্ছে...' : 'বিক্রি সম্পন্ন করুন'}
        </button>
      </aside>
    </div>
  );
}
