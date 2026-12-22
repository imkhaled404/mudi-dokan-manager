'use client';

import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownToLine,
  ArrowLeftRight,
  Package,
  Pencil,
  Plus,
  Search,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import type { BootstrapData, Product } from '@/lib/types';
import { formatTaka, getNextMonday, toBnDigits, toISODateLocal } from '@/lib/format';

interface InventoryViewProps {
  data: BootstrapData;
  onRefresh: () => Promise<void>;
  onToast: (msg: string, isError?: boolean) => void;
}

const PRODUCT_CATEGORIES = [
  'শস্য',
  'তেল',
  'ডাল',
  'মুদি',
  'দুগ্ধজাত',
  'সবজি',
  'গৃহস্থালি',
  'পানীয়',
  'মসলা',
  'বেকারি',
];

const PRODUCT_UNITS = ['কেজি', 'লিটার', 'ডজন', 'পিস', 'প্যাকেট', 'বোতল', 'বস্তা'];

export default function InventoryView({
  data,
  onRefresh,
  onToast,
}: InventoryViewProps) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');

  const [editModal, setEditModal] = useState<{ open: boolean; product: Product | null }>({
    open: false,
    product: null,
  });
  const [stockModal, setStockModal] = useState<{
    mode: 'receive' | 'adjust';
    product: Product;
  } | null>(null);

  // Form states for add/edit
  const [pName, setPName] = useState('');
  const [pCat, setPCat] = useState('মুদি');
  const [pUnit, setPUnit] = useState('কেজি');
  const [pCost, setPCost] = useState('');
  const [pSell, setPSell] = useState('');
  const [pStock, setPStock] = useState('');
  const [pAlert, setPAlert] = useState('10');
  const [saving, setSaving] = useState(false);

  // Stock modal states
  const [sQty, setSQty] = useState('');
  const [sUnitCost, setSUnitCost] = useState('');
  const [sSupplierId, setSSupplierId] = useState('');
  const [sAddDue, setSAddDue] = useState(true);
  const [sDueDate, setSDueDate] = useState(() => toISODateLocal(getNextMonday()));
  const [sNote, setSNote] = useState('');

  const categories = useMemo(() => {
    const set = new Set<string>(PRODUCT_CATEGORIES);
    data.products.forEach((p) => set.add(p.category));
    return Array.from(set);
  }, [data.products]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.products.filter((p) => {
      if (category !== 'all' && p.category !== category) return false;
      if (q && !p.name.toLowerCase().includes(q) && !p.category.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [data.products, search, category]);

  const summary = useMemo(() => {
    const totalValue = data.products.reduce((acc, p) => acc + p.stock * p.costPrice, 0);
    const lowCount = data.products.filter((p) => p.stock <= p.alertThreshold).length;
    return { count: data.products.length, totalValue, lowCount };
  }, [data.products]);

  function openAdd() {
    setPName('');
    setPCat('মুদি');
    setPUnit('কেজি');
    setPCost('');
    setPSell('');
    setPStock('0');
    setPAlert('10');
    setEditModal({ open: true, product: null });
  }

  function openEdit(product: Product) {
    setPName(product.name);
    setPCat(product.category);
    setPUnit(product.unit);
    setPCost(String(product.costPrice));
    setPSell(String(product.sellPrice));
    setPStock(String(product.stock));
    setPAlert(String(product.alertThreshold));
    setEditModal({ open: true, product });
  }

  function openStock(mode: 'receive' | 'adjust', product: Product) {
    setSQty('');
    setSUnitCost(String(product.costPrice));
    setSSupplierId(data.suppliers[0] ? String(data.suppliers[0].id) : '');
    setSAddDue(mode === 'receive');
    setSNote('');
    setStockModal({ mode, product });
  }

  async function saveProduct(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name: pName,
        category: pCat,
        unit: pUnit,
        costPrice: Number(pCost),
        sellPrice: Number(pSell),
        stock: Number(pStock),
        alertThreshold: Number(pAlert),
      };
      const url = editModal.product ? `/api/products/${editModal.product.id}` : '/api/products';
      const method = editModal.product ? 'PATCH' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const err = await res.json();
        onToast(err.error || 'পণ্য সংরক্ষণ করা যায়নি।', true);
      } else {
        setEditModal({ open: false, product: null });
        await onRefresh();
        onToast(editModal.product ? 'পণ্য আপডেট হয়েছে।' : 'নতুন পণ্য যোগ হয়েছে।');
      }
    } finally {
      setSaving(false);
    }
  }

  async function deleteProduct(product: Product) {
    if (!confirm(`"${product.name}" মুছে ফেলতে চান?`)) return;
    const res = await fetch(`/api/products/${product.id}`, { method: 'DELETE' });
    if (res.ok) {
      setEditModal({ open: false, product: null });
      await onRefresh();
      onToast(`"${product.name}" মুছে ফেলা হয়েছে।`);
    }
  }

  async function submitStock(e: React.FormEvent) {
    e.preventDefault();
    if (!stockModal) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/products/${stockModal.product.id}/stock`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: stockModal.mode,
          qty: Number(sQty),
          unitCost: Number(sUnitCost),
          supplierId: stockModal.mode === 'receive' && sSupplierId ? Number(sSupplierId) : null,
          addSupplierDue: stockModal.mode === 'receive' && sAddDue,
          dueDate: stockModal.mode === 'receive' && sAddDue ? sDueDate : null,
          note: sNote,
        }),
      });
      const dataRes = await res.json();
      if (!res.ok) {
        onToast(dataRes.error || 'স্টক আপডেট করা যায়নি।', true);
      } else {
        setStockModal(null);
        await onRefresh();
        onToast(
          stockModal.mode === 'receive'
            ? `${stockModal.product.name}-এর স্টক গ্রহণ সম্পন্ন হয়েছে।`
            : `${stockModal.product.name}-এর স্টক সমন্বয় হয়েছে।`
        );
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* 3 Summary Cards */}
      <div className="kpi-grid-3">
        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">মোট পণ্য</span>
            <span className="kpi-icon orange">
              <Package size={17} />
            </span>
          </div>
          <div className="kpi-value">{toBnDigits(summary.count)}</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">স্টকের মূল্য</span>
            <span className="kpi-icon orange">
              <Wallet size={17} />
            </span>
          </div>
          <div className="kpi-value">{formatTaka(summary.totalValue)}</div>
        </div>

        <div className="kpi-card">
          <div className="kpi-top">
            <span className="kpi-label">স্টক কমে গেছে</span>
            <span className="kpi-icon red">
              <AlertTriangle size={17} />
            </span>
          </div>
          <div className="kpi-value red">{toBnDigits(summary.lowCount)}</div>
        </div>
      </div>

      {/* Filter & Add Toolbar */}
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
        <div className="input-icon-wrap" style={{ flex: '1 1 240px' }}>
          <Search size={16} className="input-icon-left" />
          <input
            className="input"
            placeholder="পণ্য বা ক্যাটাগরি খুঁজুন"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          className="select mobile-full-select"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          <option value="all">সব ক্যাটাগরি ({toBnDigits(data.products.length)})</option>
          {categories.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <button id="add-product-btn" className="btn btn-primary" onClick={openAdd}>
          <Plus size={17} />
          পণ্য যোগ
        </button>
      </div>

      {/* Products Table (auto-cards on mobile) */}
      <div className="card" style={{ overflow: 'hidden' }}>
        <div className="table-wrap">
          <table className="data-table mobile-cards">
            <thead>
              <tr>
                <th>পণ্য</th>
                <th>স্টক</th>
                <th>ক্রয়মূল্য</th>
                <th>বিক্রয়মূল্য</th>
                <th className="text-right">অ্যাকশন</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((p) => {
                const isLow = p.stock <= p.alertThreshold;
                const marginPct =
                  p.sellPrice > 0
                    ? Math.round(((p.sellPrice - p.costPrice) / p.sellPrice) * 100)
                    : 0;
                return (
                  <tr key={p.id}>
                    <td data-primary="true">
                      <div style={{ fontWeight: 700, fontSize: 15 }}>{p.name}</div>
                      <div style={{ fontSize: 12, color: 'var(--text-muted)' }}>{p.category}</div>
                    </td>
                    <td data-label="স্টক">
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 7, justifyContent: 'flex-end' }}>
                          <strong style={{ color: isLow ? 'var(--red)' : 'var(--text)' }}>
                            {toBnDigits(p.stock)} {p.unit}
                          </strong>
                          {isLow && <span className="pill pill-red">কম</span>}
                        </div>
                        <div style={{ fontSize: 11.5, color: 'var(--text-muted)' }}>
                          অ্যালার্ট: {toBnDigits(p.alertThreshold)} বা কমে
                        </div>
                      </div>
                    </td>
                    <td data-label="ক্রয়মূল্য">{formatTaka(p.costPrice)}</td>
                    <td data-label="বিক্রয়মূল্য">
                      <div>
                        <div style={{ fontWeight: 600 }}>{formatTaka(p.sellPrice)}</div>
                        <div
                          style={{
                            fontSize: 12,
                            color: marginPct >= 0 ? 'var(--green)' : 'var(--red)',
                            fontWeight: 600,
                          }}
                        >
                          লাভ {toBnDigits(marginPct)}%
                        </div>
                      </div>
                    </td>
                    <td className="text-right" data-actions="true">
                      <div style={{ display: 'inline-flex', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                        <button
                          className="btn btn-secondary btn-xs"
                          onClick={() => openStock('receive', p)}
                        >
                          <ArrowDownToLine size={13} />
                          স্টক গ্রহণ
                        </button>
                        <button
                          className="btn btn-secondary btn-xs"
                          onClick={() => openStock('adjust', p)}
                        >
                          <ArrowLeftRight size={13} />
                          সমন্বয়
                        </button>
                        <button
                          className="btn btn-secondary btn-xs"
                          onClick={() => openEdit(p)}
                        >
                          <Pencil size={13} />
                          সম্পাদনা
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

      {/* Add / Edit Product Modal */}
      {editModal.open && (
        <div className="modal-backdrop" onClick={() => setEditModal({ open: false, product: null })}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <h3>{editModal.product ? 'পণ্য সম্পাদনা' : 'নতুন পণ্য যোগ করুন'}</h3>
              <button
                className="btn-icon"
                onClick={() => setEditModal({ open: false, product: null })}
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={saveProduct}>
              <div className="modal-body">
                <div className="field">
                  <label>পণ্যের নাম</label>
                  <input
                    className="input"
                    placeholder="যেমন: বাসমতি চাল"
                    value={pName}
                    onChange={(e) => setPName(e.target.value)}
                    required
                  />
                </div>
                <div className="form-grid-2">
                  <div className="field">
                    <label>ক্যাটাগরি</label>
                    <select className="select" value={pCat} onChange={(e) => setPCat(e.target.value)}>
                      {categories.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="field">
                    <label>ইউনিট</label>
                    <select className="select" value={pUnit} onChange={(e) => setPUnit(e.target.value)}>
                      {PRODUCT_UNITS.map((u) => (
                        <option key={u} value={u}>
                          {u}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="form-grid-2">
                  <div className="field">
                    <label>কেনা দাম (৳)</label>
                    <input
                      type="number"
                      step="any"
                      min="0"
                      className="input"
                      value={pCost}
                      onChange={(e) => setPCost(e.target.value)}
                      required
                    />
                  </div>
                  <div className="field">
                    <label>বিক্রয় মূল্য (৳)</label>
                    <input
                      type="number"
                      step="any"
                      min="1"
                      className="input"
                      value={pSell}
                      onChange={(e) => setPSell(e.target.value)}
                      required
                    />
                  </div>
                </div>
                <div className="form-grid-2">
                  {!editModal.product && (
                    <div className="field">
                      <label>শুরুর স্টক</label>
                      <input
                        type="number"
                        step="any"
                        min="0"
                        className="input"
                        value={pStock}
                        onChange={(e) => setPStock(e.target.value)}
                      />
                    </div>
                  )}
                  <div className="field">
                    <label>কম স্টক অ্যালার্ট সীমা</label>
                    <input
                      type="number"
                      step="any"
                      min="0"
                      className="input"
                      value={pAlert}
                      onChange={(e) => setPAlert(e.target.value)}
                    />
                  </div>
                </div>
              </div>
              <div className="modal-foot" style={{ justifyContent: 'space-between' }}>
                {editModal.product ? (
                  <button
                    type="button"
                    className="btn btn-danger-soft btn-sm"
                    onClick={() => deleteProduct(editModal.product!)}
                  >
                    <Trash2 size={15} />
                    মুছুন
                  </button>
                ) : (
                  <span />
                )}
                <div style={{ display: 'flex', gap: 10 }}>
                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={() => setEditModal({ open: false, product: null })}
                  >
                    বাতিল
                  </button>
                  <button type="submit" className="btn btn-primary" disabled={saving}>
                    {saving ? 'সংরক্ষণ হচ্ছে...' : 'সংরক্ষণ করুন'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Receive / Adjust Stock Modal */}
      {stockModal && (
        <div className="modal-backdrop" onClick={() => setStockModal(null)}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <h3>
                {stockModal.mode === 'receive' ? 'স্টক গ্রহণ' : 'স্টক সমন্বয়'} –{' '}
                {stockModal.product.name}
              </h3>
              <button className="btn-icon" onClick={() => setStockModal(null)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={submitStock}>
              <div className="modal-body">
                <div style={{ fontSize: 13.5, color: 'var(--text-secondary)' }}>
                  বর্তমান স্টক:{' '}
                  <strong>
                    {toBnDigits(stockModal.product.stock)} {stockModal.product.unit}
                  </strong>
                </div>

                <div className="form-grid-2">
                  <div className="field">
                    <label>
                      {stockModal.mode === 'receive'
                        ? `গ্রহণের পরিমাণ (${stockModal.product.unit})`
                        : `সমন্বয় (+/- ${stockModal.product.unit})`}
                    </label>
                    <input
                      type="number"
                      step="any"
                      className="input"
                      placeholder={stockModal.mode === 'receive' ? 'যেমন: ২০' : 'যেমন: -২ বা +৫'}
                      value={sQty}
                      onChange={(e) => setSQty(e.target.value)}
                      required
                    />
                  </div>
                  <div className="field">
                    <label>একক কেনা দাম (৳)</label>
                    <input
                      type="number"
                      step="any"
                      min="0"
                      className="input"
                      value={sUnitCost}
                      onChange={(e) => setSUnitCost(e.target.value)}
                    />
                  </div>
                </div>

                {stockModal.mode === 'receive' && (
                  <>
                    <div className="field">
                      <label>সরবরাহকারী (ঐচ্ছিক)</label>
                      <select
                        className="select"
                        value={sSupplierId}
                        onChange={(e) => setSSupplierId(e.target.value)}
                      >
                        <option value="">-- সরবরাহকারী নির্বাচন --</option>
                        {data.suppliers.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name}
                          </option>
                        ))}
                      </select>
                    </div>

                    {sSupplierId && (
                      <div className="form-grid-2" style={{ alignItems: 'center' }}>
                        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13.5 }}>
                          <input
                            type="checkbox"
                            checked={sAddDue}
                            onChange={(e) => setSAddDue(e.target.checked)}
                          />
                          সরবরাহকারীর দেনায় যোগ করুন
                        </label>
                        {sAddDue && (
                          <div className="field">
                            <label>পরিশোধের তারিখ</label>
                            <input
                              type="date"
                              className="input"
                              value={sDueDate}
                              onChange={(e) => setSDueDate(e.target.value)}
                            />
                          </div>
                        )}
                      </div>
                    )}
                  </>
                )}

                <div className="field">
                  <label>নোট</label>
                  <input
                    className="input"
                    placeholder="যেমন: নতুন চালান, ক্ষতিগ্রস্ত মাল বাদ..."
                    value={sNote}
                    onChange={(e) => setSNote(e.target.value)}
                  />
                </div>
              </div>
              <div className="modal-foot">
                <button
                  type="button"
                  className="btn btn-outline"
                  onClick={() => setStockModal(null)}
                >
                  বাতিল
                </button>
                <button type="submit" className="btn btn-primary" disabled={saving}>
                  {saving ? 'আপডেট হচ্ছে...' : 'নিশ্চিত করুন'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
