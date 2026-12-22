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

    // 1. Check Super Admin table first
    const saRes = await query(
      `SELECT id, username, password_hash, full_name
       FROM super_admins WHERE LOWER(username) = LOWER($1) LIMIT 1`,
      [username]
    );

    if (saRes.rows.length > 0) {
      const admin = saRes.rows[0];
      const ok = await verifyPassword(password, admin.password_hash);
      if (!ok) {
        return NextResponse.json(
          { error: 'ভুল ইউজারনেম বা পাসওয়ার্ড।' },
          { status: 401 }
        );
      }

      const token = signSession({
        role: 'super_admin',
        userId: admin.id,
        username: admin.username,
        impersonatingShopId: null,
      });

      const response = NextResponse.json({
        role: 'super_admin',
        admin: {
          id: admin.id,
          username: admin.username,
          fullName: admin.full_name,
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
    }

    // 2. Check Shop Owner accounts
    const res = await query(
      `SELECT id, username, password_hash, owner_name, owner_role, shop_name, status
       FROM shop_settings WHERE LOWER(username) = LOWER($1) LIMIT 1`,
      [username]
    );

    if (res.rows.length === 0) {
      return NextResponse.json(
        { error: 'ভুল ইউজারনেম বা পাসওয়ার্ড।' },
        { status: 401 }
      );
    }

    const shop = res.rows[0];
    const ok = await verifyPassword(password, shop.password_hash);
    if (!ok) {
      return NextResponse.json(
        { error: 'ভুল ইউজারনেম বা পাসওয়ার্ড।' },
        { status: 401 }
      );
    }

    if (shop.status === 'suspended') {
      return NextResponse.json(
        {
          error:
            'আপনার দোকানের অ্যাকাউন্ট সাময়িকভাবে স্থগিত আছে। পুনরায় চালু করতে সুপার অ্যাডমিনের সাথে যোগাযোগ করুন।',
        },
        { status: 403 }
      );
    }

    const token = signSession({
      role: 'shop',
      userId: shop.id,
      shopId: shop.id,
      username: shop.username,
    });

    const response = NextResponse.json({
      role: 'shop',
      shopId: shop.id,
      shopName: shop.shop_name,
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
