import { NextResponse } from 'next/server';
import { getSuperAdminSession } from '@/lib/auth';
import { query } from '@/lib/db';
import { getClientIp, logAudit, verifySameOrigin } from '@/lib/security';

export async function PATCH(req: Request) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: 'অবৈধ অনুরোধের উৎস।' }, { status: 403 });
  }

  const adminSession = await getSuperAdminSession();
  if (!adminSession) {
    return NextResponse.json({ error: 'সুপার অ্যাডমিন অনুমতি প্রয়োজন।' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const bkashNumber = String(body.bkashNumber || '').trim().slice(0, 32);
    const bkashType = String(body.bkashType || 'পার্সোনাল (Send Money)').trim().slice(0, 60);
    const nagadNumber = String(body.nagadNumber || '').trim().slice(0, 32);
    const nagadType = String(body.nagadType || 'পার্সোনাল (Send Money)').trim().slice(0, 60);
    const rocketNumber = String(body.rocketNumber || '').trim().slice(0, 32);
    const supportPhone = String(body.supportPhone || '').trim().slice(0, 32);
    const paymentInstruction = String(body.paymentInstruction || '').trim().slice(0, 400);
    const registrationFee = Math.max(0, Number(body.registrationFee ?? 100));

    await query(
      `UPDATE platform_settings
       SET bkash_number = $1,
           bkash_type = $2,
           nagad_number = $3,
           nagad_type = $4,
           rocket_number = $5,
           support_phone = $6,
           payment_instruction = $7,
           registration_fee = $8,
           updated_at = NOW()
       WHERE id = 1`,
      [
        bkashNumber,
        bkashType,
        nagadNumber,
        nagadType,
        rocketNumber,
        supportPhone,
        paymentInstruction,
        registrationFee,
      ]
    );

    await logAudit({
      actorRole: 'super_admin',
      actorName: adminSession.username,
      action: 'PAYMENT_SETTINGS_UPDATED',
      detail: `বিকাশ: ${bkashNumber}, নগদ: ${nagadNumber}`,
      ip: getClientIp(req),
    });

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('Update payment settings error:', err);
    return NextResponse.json({ error: 'পেমেন্ট নম্বর সংরক্ষণ করা যায়নি।' }, { status: 500 });
  }
}
