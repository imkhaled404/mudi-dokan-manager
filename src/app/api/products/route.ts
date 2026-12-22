import { NextResponse } from 'next/server';
import { getActiveShopSession } from '@/lib/auth';
import { query } from '@/lib/db';

export async function POST(req: Request) {
  const active = await getActiveShopSession();
  if (!active) {
    return NextResponse.json({ error: 'অনুমোদিত নয়।' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const name = String(body.name || '').trim();
    const category = String(body.category || 'মুদি').trim();
    const unit = String(body.unit || 'কেজি').trim();
    const costPrice = Number(body.costPrice || 0);
    const sellPrice = Number(body.sellPrice || 0);
    const stock = Number(body.stock || 0);
    const alertThreshold = Number(body.alertThreshold ?? 10);

    if (!name || sellPrice <= 0) {
      return NextResponse.json(
        { error: 'পণ্যের নাম ও সঠিক বিক্রয় মূল্য দিন।' },
        { status: 400 }
      );
    }

    const res = await query(
      `INSERT INTO products (shop_id, name, category, unit, cost_price, sell_price, stock, alert_threshold)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`,
      [active.shopId, name, category, unit, costPrice, sellPrice, stock, alertThreshold]
    );

    return NextResponse.json({ id: res.rows[0].id }, { status: 201 });
  } catch (err) {
    console.error('Create product error:', err);
    return NextResponse.json({ error: 'পণ্য যোগ করা যায়নি।' }, { status: 500 });
  }
}
