import { NextResponse } from 'next/server';
import { getSuperAdminSession, hashPassword, verifyPassword } from '@/lib/auth';
import { query } from '@/lib/db';

export async function PATCH(req: Request) {
  const adminSession = await getSuperAdminSession();
  if (!adminSession) {
    return NextResponse.json({ error: 'সুপার অ্যাডমিন অনুমতি প্রয়োজন।' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const currentPassword = String(body.currentPassword || '');
    const newPassword = String(body.newPassword || '');

    if (newPassword.length < 4) {
      return NextResponse.json(
        { error: 'নতুন পাসওয়ার্ড কমপক্ষে ৪ অক্ষরের হতে হবে।' },
        { status: 400 }
      );
    }

    const res = await query('SELECT id, password_hash FROM super_admins WHERE id = $1 LIMIT 1', [
      adminSession.userId,
    ]);
    if (res.rows.length === 0) {
      return NextResponse.json({ error: 'অ্যাডমিন পাওয়া যায়নি।' }, { status: 404 });
    }

    const valid = await verifyPassword(currentPassword, res.rows[0].password_hash);
    if (!valid) {
      return NextResponse.json({ error: 'বর্তমান পাসওয়ার্ড সঠিক নয়।' }, { status: 400 });
    }

    const hash = await hashPassword(newPassword);
    await query('UPDATE super_admins SET password_hash = $1 WHERE id = $2', [
      hash,
      adminSession.userId,
    ]);

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('Super admin password error:', err);
    return NextResponse.json({ error: 'পাসওয়ার্ড পরিবর্তন করা যায়নি।' }, { status: 500 });
  }
}
