import { NextResponse } from 'next/server';
import { getSuperAdminSession } from '@/lib/auth';
import { query } from '@/lib/db';
import { getPlanByCode } from '@/lib/plans';

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const adminSession = await getSuperAdminSession();
  if (!adminSession) {
    return NextResponse.json({ error: 'সুপার অ্যাডমিন অনুমতি প্রয়োজন।' }, { status: 403 });
  }

  try {
    const { id } = await context.params;
    const shopId = Number(id);
    const body = await req.json();

    const shopRes = await query('SELECT id, plan_code FROM shop_settings WHERE id = $1 LIMIT 1', [
      shopId,
    ]);
    if (shopRes.rows.length === 0) {
      return NextResponse.json({ error: 'দোকান পাওয়া যায়নি।' }, { status: 404 });
    }

    const planCode = body.planCode
      ? getPlanByCode(body.planCode).code
      : shopRes.rows[0].plan_code;
    const amount = Number(body.amount || 0);
    const billingMonth = String(
      body.billingMonth || new Date().toISOString().slice(0, 7)
    ).trim();
    const method = String(body.method || 'বিকাশ').trim();
    const note = String(body.note || '').trim();
    const nextBillingDate =
      body.nextBillingDate ||
      new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

    if (!Number.isFinite(amount) || amount < 0) {
      return NextResponse.json({ error: 'সঠিক টাকার পরিমাণ দিন।' }, { status: 400 });
    }

    await query(
      `INSERT INTO subscription_payments (shop_id, plan_code, amount, billing_month, method, note)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [shopId, planCode, amount, billingMonth, method, note]
    );

    await query(
      `UPDATE shop_settings
       SET plan_code = $1,
           billing_status = 'paid',
           status = 'active',
           next_billing_date = $2,
           updated_at = NOW()
       WHERE id = $3`,
      [planCode, nextBillingDate, shopId]
    );

    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (err) {
    console.error('Record subscription payment error:', err);
    return NextResponse.json({ error: 'বিল পরিশোধ সংরক্ষণ করা যায়নি।' }, { status: 500 });
  }
}
