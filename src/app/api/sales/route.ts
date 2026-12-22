import { NextResponse } from 'next/server';
import { getActiveShopSession } from '@/lib/auth';
import { ensureInitialized, getPool } from '@/lib/db';

interface CartItemInput {
  productId: number;
  qty: number;
}

export async function POST(req: Request) {
  const active = await getActiveShopSession();
  if (!active) {
    return NextResponse.json({ error: 'অনুমোদিত নয়।' }, { status: 401 });
  }

  await ensureInitialized();
  const client = await getPool().connect();

  try {
    const body = await req.json();
    const items: CartItemInput[] = Array.isArray(body.items) ? body.items : [];
    const paymentType: 'cash' | 'due' = body.paymentType === 'due' ? 'due' : 'cash';
    const customerId = body.customerId ? Number(body.customerId) : null;
    const dueDate = body.dueDate ? String(body.dueDate) : null;
    const note = String(body.note || '').trim();

    if (items.length === 0) {
      return NextResponse.json({ error: 'বিলে অন্তত একটি পণ্য যোগ করুন।' }, { status: 400 });
    }
    if (paymentType === 'due' && !customerId) {
      return NextResponse.json({ error: 'বাকিতে বিক্রির জন্য ক্রেতা নির্বাচন করুন।' }, { status: 400 });
    }

    await client.query('BEGIN');

    if (paymentType === 'due' && customerId) {
      const cCheck = await client.query(
        'SELECT id FROM customers WHERE id = $1 AND shop_id = $2',
        [customerId, active.shopId]
      );
      if (cCheck.rows.length === 0) {
        await client.query('ROLLBACK');
        return NextResponse.json({ error: 'ক্রেতা পাওয়া যায়নি।' }, { status: 404 });
      }
    }

    let subtotal = 0;
    let totalCost = 0;
    const resolvedItems: Array<{
      productId: number;
      name: string;
      unit: string;
      qty: number;
      costPrice: number;
      sellPrice: number;
      lineTotal: number;
    }> = [];

    for (const item of items) {
      const qty = Number(item.qty || 0);
      if (qty <= 0) continue;

      const prodRes = await client.query(
        'SELECT * FROM products WHERE id = $1 AND shop_id = $2 FOR UPDATE',
        [item.productId, active.shopId]
      );
      if (prodRes.rows.length === 0) {
        await client.query('ROLLBACK');
        return NextResponse.json({ error: 'পণ্য পাওয়া যায়নি।' }, { status: 404 });
      }
      const p = prodRes.rows[0];
      const currentStock = Number(p.stock);
      if (qty > currentStock) {
        await client.query('ROLLBACK');
        return NextResponse.json(
          { error: `"${p.name}" এর স্টক পর্যাপ্ত নয় (আছে ${currentStock} ${p.unit})।` },
          { status: 400 }
        );
      }

      const sellPrice = Number(p.sell_price);
      const costPrice = Number(p.cost_price);
      const lineTotal = sellPrice * qty;
      subtotal += lineTotal;
      totalCost += costPrice * qty;

      await client.query(
        'UPDATE products SET stock = stock - $1 WHERE id = $2 AND shop_id = $3',
        [qty, p.id, active.shopId]
      );
      await client.query(
        `INSERT INTO stock_movements (shop_id, product_id, type, qty_change, unit_cost, total_cost, note)
         VALUES ($1, $2, 'sale', $3, $4, $5, 'বিক্রি')`,
        [active.shopId, p.id, -qty, costPrice, costPrice * qty]
      );

      resolvedItems.push({
        productId: p.id,
        name: p.name,
        unit: p.unit,
        qty,
        costPrice,
        sellPrice,
        lineTotal,
      });
    }

    const billRes = await client.query(
      'SELECT COALESCE(MAX(bill_no), 100) + 1 AS next_no FROM sales WHERE shop_id = $1',
      [active.shopId]
    );
    const billNo = Number(billRes.rows[0].next_no);
    const profit = subtotal - totalCost;
    const paidAmount = paymentType === 'cash' ? subtotal : 0;
    const dueAmount = paymentType === 'due' ? subtotal : 0;

    const saleRes = await client.query(
      `INSERT INTO sales (shop_id, bill_no, payment_type, customer_id, due_date, subtotal, total_cost, profit, paid_amount, due_amount, note)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING id`,
      [
        active.shopId,
        billNo,
        paymentType,
        paymentType === 'due' ? customerId : null,
        paymentType === 'due' ? dueDate : null,
        subtotal,
        totalCost,
        profit,
        paidAmount,
        dueAmount,
        note,
      ]
    );

    const saleId = saleRes.rows[0].id;
    for (const ri of resolvedItems) {
      await client.query(
        `INSERT INTO sale_items (sale_id, product_id, product_name, unit, qty, cost_price, sell_price, line_total)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [saleId, ri.productId, ri.name, ri.unit, ri.qty, ri.costPrice, ri.sellPrice, ri.lineTotal]
      );
    }

    if (paymentType === 'due' && customerId && dueDate) {
      await client.query(
        `UPDATE customers SET due_date = COALESCE(due_date, $1) WHERE id = $2 AND shop_id = $3`,
        [dueDate, customerId, active.shopId]
      );
    }

    await client.query('COMMIT');
    return NextResponse.json({ id: saleId, billNo, subtotal, profit }, { status: 201 });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Create sale error:', err);
    return NextResponse.json({ error: 'বিক্রি সম্পন্ন করা যায়নি।' }, { status: 500 });
  } finally {
    client.release();
  }
}
