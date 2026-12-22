import { NextResponse } from 'next/server';
import { getActiveShopSession } from '@/lib/auth';
import { query } from '@/lib/db';

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const active = await getActiveShopSession();
  if (!active) {
    return NextResponse.json({ error: 'অনুমোদিত নয়।' }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    const productId = Number(id);
    const body = await req.json();

    const name = String(body.name || '').trim();
    const category = String(body.category || 'মুদি').trim();
    const unit = String(body.unit || 'কেজি').trim();
    const costPrice = Number(body.costPrice || 0);
    const sellPrice = Number(body.sellPrice || 0);
    const alertThreshold = Number(body.alertThreshold ?? 10);

    if (!name || sellPrice <= 0) {
      return NextResponse.json(
        { error: 'পণ্যের নাম ও বিক্রয় মূল্য সঠিকভাবে দিন।' },
        { status: 400 }
      );
    }

    await query(
      `UPDATE products
       SET name = $1, category = $2, unit = $3, cost_price = $4, sell_price = $5, alert_threshold = $6
       WHERE id = $7 AND shop_id = $8`,
      [name, category, unit, costPrice, sellPrice, alertThreshold, productId, active.shopId]
    );

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('Update product error:', err);
    return NextResponse.json({ error: 'পণ্য আপডেট করা যায়নি।' }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const active = await getActiveShopSession();
  if (!active) {
    return NextResponse.json({ error: 'অনুমোদিত নয়।' }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    await query('DELETE FROM products WHERE id = $1 AND shop_id = $2', [
      Number(id),
      active.shopId,
    ]);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('Delete product error:', err);
    return NextResponse.json({ error: 'পণ্য মোছা যায়নি।' }, { status: 500 });
  }
}
