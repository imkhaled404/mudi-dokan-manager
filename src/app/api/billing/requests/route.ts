import { NextResponse } from 'next/server';
import { getActiveShopSession } from '@/lib/auth';
import { query } from '@/lib/db';
import { getPlanByCode } from '@/lib/plans';
import { getClientIp, logAudit, verifySameOrigin } from '@/lib/security';

export async function POST(req: Request) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: 'অবৈধ অনুরোধের উৎস।' }, { status: 403 });
  }

  const active = await getActiveShopSession();
  if (!active) {
    return NextResponse.json({ error: 'অনুমোদিত নয়।' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const plan = getPlanByCode(body.planCode);
    const billingMonth = String(
      body.billingMonth || new Date().toISOString().slice(0, 7)
    )
      .trim()
      .slice(0, 16);
    const method = ['বিকাশ', 'নগদ', 'রকেট', 'ব্যাংক'].includes(body.method)
      ? body.method
      : 'বিকাশ';
    const senderPhone = String(body.senderPhone || '').trim().slice(0, 32);
    const trxId = String(body.trxId || '').trim().toUpperCase().slice(0, 48);
    const note = String(body.note || '').trim().slice(0, 200);
    const amount = Number(body.amount || plan.monthlyFee);

    if (plan.monthlyFee <= 0 || amount <= 0) {
      return NextResponse.json(
        { error: 'পেইড প্যাকেজ (স্টার্টার, স্ট্যান্ডার্ড, প্রো বা আনলিমিটেড) বেছে নিন।' },
        { status: 400 }
      );
    }

    if (!senderPhone || senderPhone.length < 10) {
      return NextResponse.json(
        { error: 'সঠিক প্রেরক মোবাইল নম্বর দিন (যে নম্বর থেকে টাকা পাঠিয়েছেন)।' },
        { status: 400 }
      );
    }

    if (!trxId || trxId.length < 5) {
      return NextResponse.json(
        { error: 'সঠিক ট্রানজেকশন আইডি (TrxID) লিখুন।' },
        { status: 400 }
      );
    }

    // Prevent duplicate TrxID reuse across shops (anti-fraud)
    const dupTrx = await query(
      `SELECT id FROM payment_requests WHERE UPPER(trx_id) = $1 AND status != 'rejected' LIMIT 1`,
      [trxId]
    );
    if (dupTrx.rows.length > 0) {
      return NextResponse.json(
        { error: 'এই ট্রানজেকশন আইডি (TrxID) ইতিমধ্যেই জমা দেওয়া হয়েছে।' },
        { status: 409 }
      );
    }

    const res = await query(
      `INSERT INTO payment_requests (shop_id, plan_code, amount, billing_month, method, sender_phone, trx_id, note, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,'pending') RETURNING id`,
      [active.shopId, plan.code, amount, billingMonth, method, senderPhone, trxId, note]
    );

    await logAudit({
      actorRole: 'shop',
      actorName: active.session.username,
      shopId: active.shopId,
      action: 'BILL_PAYMENT_SUBMITTED',
      detail: `${method} ৳${amount} · TrxID: ${trxId} (${plan.nameBn})`,
      ip: getClientIp(req),
    });

    return NextResponse.json({ id: res.rows[0].id }, { status: 201 });
  } catch (err) {
    console.error('Submit billing request error:', err);
    return NextResponse.json(
      { error: 'পেমেন্ট রিকোয়েস্ট জমা দেওয়া যায়নি।' },
      { status: 500 }
    );
  }
}
