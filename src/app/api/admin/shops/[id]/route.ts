import { NextResponse } from 'next/server';
import { getSuperAdminSession, hashPassword } from '@/lib/auth';
import { query } from '@/lib/db';
import { getPlanByCode } from '@/lib/plans';

export async function PATCH(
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

    const curRes = await query('SELECT * FROM shop_settings WHERE id = $1 LIMIT 1', [shopId]);
    if (curRes.rows.length === 0) {
      return NextResponse.json({ error: 'দোকান পাওয়া যায়নি।' }, { status: 404 });
    }
    const cur = curRes.rows[0];

    const shopName =
      body.shopName !== undefined ? String(body.shopName).trim() : cur.shop_name;
    const ownerName =
      body.ownerName !== undefined ? String(body.ownerName).trim() : cur.owner_name;
    const shopPhone =
      body.shopPhone !== undefined ? String(body.shopPhone).trim() : cur.shop_phone;
    const shopAddress =
      body.shopAddress !== undefined ? String(body.shopAddress).trim() : cur.shop_address;
    const planCode =
      body.planCode !== undefined ? getPlanByCode(body.planCode).code : cur.plan_code;
    const enforceLimit =
      body.enforceLimit !== undefined ? Boolean(body.enforceLimit) : Boolean(cur.enforce_limit);
    const status =
      body.status === 'suspended' || body.status === 'active' ? body.status : cur.status;

    const plan = getPlanByCode(planCode);
    let billingStatus =
      body.billingStatus === 'paid' || body.billingStatus === 'due' || body.billingStatus === 'free'
        ? body.billingStatus
        : cur.billing_status;

    if (plan.monthlyFee === 0) {
      billingStatus = 'free';
    } else if (billingStatus === 'free') {
      billingStatus = 'due';
    }

    const nextBillingDate =
      body.nextBillingDate !== undefined
        ? body.nextBillingDate || null
        : cur.next_billing_date;

    const shouldRevoke = status === 'suspended' || Boolean(body.newPassword);

    await query(
      `UPDATE shop_settings
       SET shop_name = $1,
           owner_name = $2,
           shop_phone = $3,
           shop_address = $4,
           plan_code = $5,
           enforce_limit = $6,
           status = $7,
           billing_status = $8,
           next_billing_date = $9,
           token_version = CASE WHEN $10 THEN token_version + 1 ELSE token_version END,
           updated_at = NOW()
       WHERE id = $11`,
      [
        shopName,
        ownerName,
        shopPhone,
        shopAddress,
        planCode,
        enforceLimit,
        status,
        billingStatus,
        nextBillingDate,
        shouldRevoke,
        shopId,
      ]
    );

    if (body.newPassword && String(body.newPassword).length >= 6) {
      const hash = await hashPassword(String(body.newPassword));
      await query(
        'UPDATE shop_settings SET password_hash = $1, token_version = token_version + 1 WHERE id = $2',
        [hash, shopId]
      );
    }

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('Admin update shop error:', err);
    return NextResponse.json({ error: 'দোকানের তথ্য আপডেট করা যায়নি।' }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const adminSession = await getSuperAdminSession();
  if (!adminSession) {
    return NextResponse.json({ error: 'সুপার অ্যাডমিন অনুমতি প্রয়োজন।' }, { status: 403 });
  }

  try {
    const { id } = await context.params;
    await query('DELETE FROM shop_settings WHERE id = $1', [Number(id)]);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('Admin delete shop error:', err);
    return NextResponse.json({ error: 'দোকান মুছে ফেলা যায়নি।' }, { status: 500 });
  }
}
