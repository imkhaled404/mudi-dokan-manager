import { NextResponse } from 'next/server';
import { getSuperAdminSession } from '@/lib/auth';
import { ensureInitialized, getPool } from '@/lib/db';
import { getClientIp, logAudit, verifySameOrigin } from '@/lib/security';

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: 'অবৈধ অনুরোধের উৎস।' }, { status: 403 });
  }

  const adminSession = await getSuperAdminSession();
  if (!adminSession) {
    return NextResponse.json({ error: 'সুপার অ্যাডমিন অনুমতি প্রয়োজন।' }, { status: 403 });
  }

  await ensureInitialized();
  const client = await getPool().connect();

  try {
    const { id } = await context.params;
    const regId = Number(id);
    const body = await req.json();
    const decision: 'approved' | 'rejected' =
      body.decision === 'rejected' ? 'rejected' : 'approved';
    const adminNote = String(body.adminNote || '').trim().slice(0, 250);
    const planCode = ['free', 'starter', 'standard', 'pro', 'unlimited'].includes(body.planCode)
      ? body.planCode
      : 'free';

    await client.query('BEGIN');

    const regRes = await client.query(
      'SELECT * FROM shop_registrations WHERE id = $1 FOR UPDATE',
      [regId]
    );
    if (regRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return NextResponse.json({ error: 'রেজিস্ট্রেশন আবেদন পাওয়া যায়নি।' }, { status: 404 });
    }

    const reg = regRes.rows[0];
    if (reg.status !== 'pending') {
      await client.query('ROLLBACK');
      return NextResponse.json({ error: 'এই আবেদনটি ইতিমধ্যেই যাচাই সম্পন্ন হয়েছে।' }, { status: 409 });
    }

    let createdShopId: number | null = null;

    if (decision === 'approved') {
      // Check username conflict right before creating
      const [dupShop, dupAdmin] = await Promise.all([
        client.query('SELECT id FROM shop_settings WHERE LOWER(username) = LOWER($1) LIMIT 1', [
          reg.desired_username,
        ]),
        client.query('SELECT id FROM super_admins WHERE LOWER(username) = LOWER($1) LIMIT 1', [
          reg.desired_username,
        ]),
      ]);

      if (dupShop.rows.length > 0 || dupAdmin.rows.length > 0) {
        await client.query('ROLLBACK');
        return NextResponse.json(
          { error: `"${reg.desired_username}" ইউজারনেমটি ইতিমধ্যেই অন্য কেউ নিয়েছে।` },
          { status: 409 }
        );
      }

      const chosenPlan =
        body.planCode && ['free', 'starter', 'standard', 'pro', 'unlimited'].includes(body.planCode)
          ? body.planCode
          : reg.selected_plan_code || 'free';
      const nextBillingDate =
        chosenPlan === 'free'
          ? null
          : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

      const shopIns = await client.query(
        `INSERT INTO shop_settings
          (username, password_hash, owner_name, owner_role, shop_name, shop_phone, shop_address, plan_code, enforce_limit, status, billing_status, next_billing_date)
         VALUES ($1,$2,$3,'মালিক',$4,$5,$6,$7,TRUE,'active',$8,$9)
         RETURNING id`,
        [
          reg.desired_username.toLowerCase(),
          reg.password_hash,
          reg.owner_name,
          reg.shop_name,
          reg.shop_phone,
          reg.shop_address || '',
          chosenPlan,
          chosenPlan === 'free' ? 'free' : 'paid',
          nextBillingDate,
        ]
      );
      createdShopId = shopIns.rows[0].id;

      // Record registration fee + first month package total in subscription_payments
      const billingMonth = new Date().toISOString().slice(0, 7);
      const totalPaid = Number(reg.total_payable ?? reg.reg_fee ?? 100);
      await client.query(
        `INSERT INTO subscription_payments (shop_id, plan_code, amount, billing_month, method, note)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          createdShopId,
          chosenPlan,
          totalPaid,
          billingMonth,
          reg.payment_method,
          `রেজিস্ট্রেশন (৳${reg.reg_fee ?? 100}) + প্যাকেজ (৳${reg.plan_fee ?? 0}) · TrxID: ${reg.trx_id}`,
        ]
      );
    }

    await client.query(
      `UPDATE shop_registrations
       SET status = $1, admin_note = $2, created_shop_id = $3, reviewed_at = NOW()
       WHERE id = $4`,
      [decision, adminNote, createdShopId, regId]
    );

    await client.query('COMMIT');

    await logAudit({
      actorRole: 'super_admin',
      actorName: adminSession.username,
      shopId: createdShopId,
      action: decision === 'approved' ? 'REGISTRATION_APPROVED' : 'REGISTRATION_REJECTED',
      detail: `${reg.shop_name} (${reg.desired_username}) · ৳${reg.reg_fee} TrxID: ${reg.trx_id}`,
      ip: getClientIp(req),
    });

    return NextResponse.json({ ok: true, createdShopId });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Review registration error:', err);
    return NextResponse.json({ error: 'আবেদন যাচাই করা যায়নি।' }, { status: 500 });
  } finally {
    client.release();
  }
}
