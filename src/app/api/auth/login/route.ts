import { NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { SESSION_COOKIE, signSession, verifyPassword } from '@/lib/auth';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const username = String(body.username || '').trim();
    const password = String(body.password || '');

    if (!username || !password) {
      return NextResponse.json(
        { error: 'ইউজারনেম এবং পাসওয়ার্ড দিন।' },
        { status: 400 }
      );
    }

    const res = await query(
      `SELECT id, username, password_hash, owner_name, owner_role, shop_name, shop_phone, shop_address, avatar_url
       FROM shop_settings WHERE LOWER(username) = LOWER($1) LIMIT 1`,
      [username]
    );

    if (res.rows.length === 0) {
      return NextResponse.json(
        { error: 'ভুল ইউজারনেম বা পাসওয়ার্ড।' },
        { status: 401 }
      );
    }

    const user = res.rows[0];
    const ok = await verifyPassword(password, user.password_hash);
    if (!ok) {
      return NextResponse.json(
        { error: 'ভুল ইউজারনেম বা পাসওয়ার্ড।' },
        { status: 401 }
      );
    }

    const token = signSession({ userId: user.id, username: user.username });
    const response = NextResponse.json({
      profile: {
        id: user.id,
        username: user.username,
        ownerName: user.owner_name,
        ownerRole: user.owner_role,
        shopName: user.shop_name,
        shopPhone: user.shop_phone,
        shopAddress: user.shop_address,
        avatarUrl: user.avatar_url,
      },
    });

    response.cookies.set(SESSION_COOKIE, token, {
      httpOnly: true,
      sameSite: 'lax',
      secure: process.env.NODE_ENV === 'production',
      path: '/',
      maxAge: 60 * 60 * 24 * 14,
    });

    return response;
  } catch (err) {
    console.error('Login error:', err);
    return NextResponse.json(
      { error: 'লগইন করতে সমস্যা হয়েছে।' },
      { status: 500 }
    );
  }
}
