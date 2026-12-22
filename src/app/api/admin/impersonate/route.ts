import { NextResponse } from 'next/server';
import { getSuperAdminSession, SESSION_COOKIE, signSession } from '@/lib/auth';
import { query } from '@/lib/db';

export async function POST(req: Request) {
  const adminSession = await getSuperAdminSession();
  if (!adminSession) {
    return NextResponse.json({ error: 'সুপার অ্যাডমিন অনুমতি প্রয়োজন।' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const shopId = body.shopId ? Number(body.shopId) : null;

    if (shopId !== null) {
      const check = await query('SELECT id FROM shop_settings WHERE id = $1 LIMIT 1', [shopId]);
      if (check.rows.length === 0) {
        return NextResponse.json({ error: 'দোকান পাওয়া যায়নি।' }, { status: 404 });
      }
    }

    const token = signSession({
      role: 'super_admin',
      userId: adminSession.userId,
      username: adminSession.username,
      impersonatingShopId: shopId,
    });

    const response = NextResponse.json({ ok: true, impersonatingShopId: shopId });
    response.cookies.set(SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 60 * 60 * 24 * 14,
    });
    return response;
  } catch (err) {
    console.error('Impersonate error:', err);
    return NextResponse.json({ error: 'দোকান খোলা যায়নি।' }, { status: 500 });
  }
}
