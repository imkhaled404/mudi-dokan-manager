import { NextResponse } from 'next/server';
import {
  getSuperAdminSession,
  hashPassword,
  SESSION_COOKIE,
  signSession,
  verifyPassword,
} from '@/lib/auth';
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
    const currentPassword = String(body.currentPassword || '');
    const newPassword = String(body.newPassword || '');

    if (newPassword.length < 6 || newPassword.length > 128) {
      return NextResponse.json(
        { error: 'নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।' },
        { status: 400 }
      );
    }

    const res = await query(
      'SELECT id, username, password_hash FROM super_admins WHERE id = $1 LIMIT 1',
      [adminSession.userId]
    );
    if (res.rows.length === 0) {
      return NextResponse.json({ error: 'অ্যাডমিন পাওয়া যায়নি।' }, { status: 404 });
    }

    const valid = await verifyPassword(currentPassword, res.rows[0].password_hash);
    if (!valid) {
      return NextResponse.json({ error: 'বর্তমান পাসওয়ার্ড সঠিক নয়।' }, { status: 400 });
    }

    const hash = await hashPassword(newPassword);
    const upd = await query(
      'UPDATE super_admins SET password_hash = $1, token_version = token_version + 1 WHERE id = $2 RETURNING token_version',
      [hash, adminSession.userId]
    );

    await logAudit({
      actorRole: 'super_admin',
      actorName: adminSession.username,
      action: 'ADMIN_PASSWORD_CHANGED',
      detail: 'সুপার অ্যাডমিন পাসওয়ার্ড পরিবর্তন ও পুরোনো সেশন বাতিল',
      ip: getClientIp(req),
    });

    const freshToken = signSession({
      role: 'super_admin',
      userId: adminSession.userId,
      username: res.rows[0].username,
      tokenVersion: Number(upd.rows[0].token_version),
      impersonatingShopId: null,
    });

    const response = NextResponse.json({ ok: true });
    response.cookies.set(SESSION_COOKIE, freshToken, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 60 * 60 * 24 * 7,
    });
    return response;
  } catch (err) {
    console.error('Super admin password error:', err);
    return NextResponse.json({ error: 'পাসওয়ার্ড পরিবর্তন করা যায়নি।' }, { status: 500 });
  }
}
