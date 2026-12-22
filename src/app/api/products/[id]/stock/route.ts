import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { ensureInitialized, getPool } from '@/lib/db';

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'অনুমোদিত নয়।' }, { status: 401 });
  }

  await ensureInitialized();
  const client = await getPool().connect();

  try {
    const { id } = await context.params;
    const productId = Number(id);
    const body = await req.json();
    const mode: 'receive' | 'adjust' = body.mode === 'adjust' ? 'adjust' : 'receive';
    const qtyChange = Number(body.qty || 0);
    const supplierId = body.supplierId ? Number(body.supplierId) : null;
    const unitCost = body.unitCost !== undefined ? Number(body.unitCost) : null;
    const addSupplierDue = Boolean(body.addSupplierDue);
    const dueDate = body.dueDate ? String(body.dueDate) : null;
    const note = String(body.note || '').trim();

    if (!Number.isFinite(qtyChange) || qtyChange === 0) {
      return NextResponse.json({ error: 'সঠিক পরিমাণ দিন।' }, { status: 400 });
    }
    if (mode === 'receive' && qtyChange < 0) {
      return NextResponse.json({ error: 'স্টক গ্রহণের পরিমাণ ধনাত্মক হতে হবে।' }, { status: 400 });
    }

    await client.query('BEGIN');

    const prodRes = await client.query('SELECT * FROM products WHERE id = $1 FOR UPDATE', [
      productId,
    ]);
    if (prodRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return NextResponse.json({ error: 'পণ্য পাওয়া যায়নি।' }, { status: 404 });
    }

    const prod = prodRes.rows[0];
    const newStock = Math.max(0, Number(prod.stock) + qtyChange);
    const effectiveCost = unitCost !== null && unitCost > 0 ? unitCost : Number(prod.cost_price);

    await client.query(
      'UPDATE products SET stock = $1, cost_price = $2 WHERE id = $3',
      [newStock, effectiveCost, productId]
    );

    const totalCost = Math.abs(qtyChange) * effectiveCost;
    await client.query(
      `INSERT INTO stock_movements (product_id, supplier_id, type, qty_change, unit_cost, total_cost, note)
       VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [productId, supplierId, mode, qtyChange, effectiveCost, totalCost, note]
    );

    if (mode === 'receive' && supplierId && addSupplierDue && totalCost > 0) {
      await client.query(
        `INSERT INTO supplier_transactions (supplier_id, type, amount, due_date, note)
         VALUES ($1, 'purchase', $2, $3, $4)`,
        [
          supplierId,
          totalCost,
          dueDate,
          note || `${prod.name} (${qtyChange} ${prod.unit}) স্টক গ্রহণ`,
        ]
      );
      if (dueDate) {
        await client.query(
          `UPDATE suppliers SET due_date = COALESCE(due_date, $1) WHERE id = $2`,
          [dueDate, supplierId]
        );
      }
    }

    await client.query('COMMIT');
    return NextResponse.json({ ok: true, newStock });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Stock update error:', err);
    return NextResponse.json({ error: 'স্টক আপডেট করা যায়নি।' }, { status: 500 });
  } finally {
    client.release();
  }
}
