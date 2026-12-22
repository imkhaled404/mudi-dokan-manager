import { NextResponse } from 'next/server';
import { getSuperAdminSession } from '@/lib/auth';
import { ensureInitialized, getPool } from '@/lib/db';
import { getPlanByCode } from '@/lib/plans';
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
    const reqId = Number(id);
    const body = await req.json();
    const decision: 'approved' | 'rejected' =
      body.decision === 'rejected' ? 'rejected' : 'approved';
    const adminNote = String(body.adminNote || '').trim().slice(0, 200);

    await client.query('BEGIN');

    const prRes = await client.query(
      'SELECT * FROM payment_requests WHERE id = $1 FOR UPDATE',
      [reqId]
    );
    if (prRes.rows.length === 0) {
      await client.query('ROLLBACK');
      return NextResponse.json({ error: 'পেমেন্ট রিকোয়েস্ট পাওয়া যায়নি।' }, { status: 404 });
    }
    const pr = prRes.rows[0];
    if (pr.status !== 'pending') {
      await client.query('ROLLBACK');
      return NextResponse.json({ error: 'এই রিকোয়েস্টটি ইতিমধ্যেই যাচাই হয়েছে।' }, { status: 409 });
    }

    await client.query(
      `UPDATE payment_requests
       SET status = $1, admin_note = $2, reviewed_at = NOW()
       WHERE id = $3`,
      [decision, adminNote, reqId]
    );

    if (decision === 'approved') {
      const plan = getPlanByCode(pr.plan_code);
      const nextDate = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)
        .toISOString()
        .slice(0, 10);

      await client.query(
        `INSERT INTO subscription_payments (shop_id, plan_code, amount, billing_month, method, note)
         VALUES ($1,$2,$3,$4,$5,$6)`,
        [
          pr.shop_id,
          plan.code,
          Number(pr.amount),
          pr.billing_month,
          pr.method,
          `TrxID: ${pr.trx_id} (${pr.sender_phone})${adminNote ? ` · ${adminNote}` : ''}`,
        ]
      );

      await client.query(
        `UPDATE shop_settings
         SET plan_code = $1,
             billing_status = 'paid',
             status = 'active',
             next_billing_date = $2,
             updated_at = NOW()
         WHERE id = $3`,
        [plan.code, nextDate, pr.shop_id]
      );
    }

    await client.query('COMMIT');

    await logAudit({
      actorRole: 'super_admin',
      actorName: adminSession.username,
      shopId: pr.shop_id,
      action: decision === 'approved' ? 'PAYMENT_APPROVED' : 'PAYMENT_REJECTED',
      detail: `${pr.method} ৳${pr.amount} · TrxID: ${pr.trx_id}${adminNote ? ` (${adminNote})` : ''}`,
      ip: getClientIp(req),
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Review payment request error:', err);
    return NextResponse.json({ error: 'রিকোয়েস্ট আপডেট করা যায়নি।' }, { status: 500 });
  } finally {
    client.release();
  }
}
