import { NextResponse } from 'next/server';
import { query } from '@/lib/db';
import { SESSION_COOKIE, signSession, verifyPassword } from '@/lib/auth';
import {
  checkLoginRateLimit,
  getClientIp,
  logAudit,
  recordLoginAttempt,
  verifySameOrigin,
} from '@/lib/security';
import { toBnDigits } from '@/lib/format';

export async function POST(req: Request) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: 'অবৈধ অনুরোধের উৎস।' }, { status: 403 });
  }

  const ip = getClientIp(req);

  try {
    const body = await req.json();
    const username = String(body.username || '').trim();
    const password = String(body.password || '');

    if (!username || !password || username.length > 64 || password.length > 128) {
      return NextResponse.json(
        { error: 'ইউজারনেম এবং পাসওয়ার্ড দিন।' },
        { status: 400 }
      );
    }

    const rate = await checkLoginRateLimit(ip, username);
    if (!rate.allowed) {
      await logAudit({
        actorRole: 'anonymous',
        actorName: username,
        action: 'LOGIN_RATE_LIMITED',
        detail: `অতিরিক্ত ভুল চেষ্টার কারণে লক (${rate.retryMinutes} মিনিট)`,
        ip,
      });
      return NextResponse.json(
        {
          error: `অতিরিক্ত ভুল লগইন চেষ্টার কারণে ${toBnDigits(rate.retryMinutes || 15)} মিনিট পর আবার চেষ্টা করুন।`,
        },
        { status: 429 }
      );
    }

    // 1. Check Super Admin table
    const saRes = await query(
      `SELECT id, username, password_hash, full_name, token_version
       FROM super_admins WHERE LOWER(username) = LOWER($1) LIMIT 1`,
      [username]
    );

    if (saRes.rows.length > 0) {
      const admin = saRes.rows[0];
      const ok = await verifyPassword(password, admin.password_hash);
      if (!ok) {
        await recordLoginAttempt(ip, username, false);
        await logAudit({
          actorRole: 'super_admin',
          actorName: username,
          action: 'LOGIN_FAILED',
          detail: 'ভুল সুপার অ্যাডমিন পাসওয়ার্ড',
          ip,
        });
        return NextResponse.json(
          { error: 'ভুল ইউজারনেম বা পাসওয়ার্ড।' },
          { status: 401 }
        );
      }

      await recordLoginAttempt(ip, username, true);
      await logAudit({
        actorRole: 'super_admin',
        actorName: admin.username,
        action: 'LOGIN_SUCCESS',
        detail: 'সুপার অ্যাডমিন প্যানেলে লগইন',
        ip,
      });

      const token = signSession({
        role: 'super_admin',
        userId: admin.id,
        username: admin.username,
        tokenVersion: Number(admin.token_version || 1),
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
        maxAge: 60 * 60 * 24 * 7,
      });
      return response;
    }

    // 2. Check Shop Owner accounts
    const res = await query(
      `SELECT id, username, password_hash, owner_name, owner_role, shop_name, status, token_version
       FROM shop_settings WHERE LOWER(username) = LOWER($1) LIMIT 1`,
      [username]
    );

    if (res.rows.length === 0) {
      await recordLoginAttempt(ip, username, false);
      return NextResponse.json(
        { error: 'ভুল ইউজারনেম বা পাসওয়ার্ড।' },
        { status: 401 }
      );
    }

    const shop = res.rows[0];
    const ok = await verifyPassword(password, shop.password_hash);
    if (!ok) {
      await recordLoginAttempt(ip, username, false);
      await logAudit({
        actorRole: 'shop',
        actorName: username,
        shopId: shop.id,
        action: 'LOGIN_FAILED',
        detail: `${shop.shop_name} — ভুল পাসওয়ার্ড`,
        ip,
      });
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

    await recordLoginAttempt(ip, username, true);
    await logAudit({
      actorRole: 'shop',
      actorName: shop.username,
      shopId: shop.id,
      action: 'LOGIN_SUCCESS',
      detail: `${shop.shop_name} লগইন`,
      ip,
    });

    const token = signSession({
      role: 'shop',
      userId: shop.id,
      shopId: shop.id,
      username: shop.username,
      tokenVersion: Number(shop.token_version || 1),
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
      maxAge: 60 * 60 * 24 * 7,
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
