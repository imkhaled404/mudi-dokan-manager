import { NextResponse } from 'next/server';
import {
  getActiveShopSession,
  hashPassword,
  SESSION_COOKIE,
  signSession,
  verifyPassword,
} from '@/lib/auth';
import { query } from '@/lib/db';
import {
  getClientIp,
  isValidAvatarDataUrl,
  logAudit,
  verifySameOrigin,
} from '@/lib/security';

export async function PATCH(req: Request) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json({ error: 'অবৈধ অনুরোধের উৎস।' }, { status: 403 });
  }

  const active = await getActiveShopSession();
  if (!active) {
    return NextResponse.json({ error: 'অনুমোদিত নয়।' }, { status: 401 });
  }

  const ip = getClientIp(req);

  try {
    const body = await req.json();

    if (body.action === 'change_password') {
      const currentPassword = String(body.currentPassword || '');
      const newPassword = String(body.newPassword || '');
      if (newPassword.length < 6 || newPassword.length > 128) {
        return NextResponse.json(
          { error: 'নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।' },
          { status: 400 }
        );
      }

      const res = await query(
        'SELECT id, username, password_hash, token_version FROM shop_settings WHERE id = $1',
        [active.shopId]
      );
      if (res.rows.length === 0) {
        return NextResponse.json({ error: 'অ্যাকাউন্ট পাওয়া যায়নি।' }, { status: 404 });
      }
      if (!active.isImpersonating) {
        const valid = await verifyPassword(currentPassword, res.rows[0].password_hash);
        if (!valid) {
          return NextResponse.json({ error: 'বর্তমান পাসওয়ার্ড সঠিক নয়।' }, { status: 400 });
        }
      }

      const newHash = await hashPassword(newPassword);
      const upd = await query(
        `UPDATE shop_settings
         SET password_hash = $1, token_version = token_version + 1, updated_at = NOW()
         WHERE id = $2 RETURNING token_version`,
        [newHash, active.shopId]
      );

      await logAudit({
        actorRole: active.isImpersonating ? 'super_admin' : 'shop',
        actorName: active.session.username,
        shopId: active.shopId,
        action: 'PASSWORD_CHANGED',
        detail: 'দোকানের পাসওয়ার্ড পরিবর্তন ও পুরোনো সেশন বাতিল',
        ip,
      });

      const response = NextResponse.json({ ok: true });
      if (!active.isImpersonating) {
        const freshToken = signSession({
          role: 'shop',
          userId: active.shopId,
          shopId: active.shopId,
          username: res.rows[0].username,
          tokenVersion: Number(upd.rows[0].token_version),
        });
        response.cookies.set(SESSION_COOKIE, freshToken, {
          httpOnly: true,
          sameSite: 'lax',
          secure: process.env.NODE_ENV === 'production',
          path: '/',
          maxAge: 60 * 60 * 24 * 7,
        });
      }
      return response;
    }

    const ownerName = String(body.ownerName || '').trim().slice(0, 100);
    const shopName = String(body.shopName || '').trim().slice(0, 100);
    const shopPhone = String(body.shopPhone || '').trim().slice(0, 32);
    const shopAddress = String(body.shopAddress || '').trim().slice(0, 200);
    const avatarUrl = typeof body.avatarUrl === 'string' ? body.avatarUrl : undefined;

    if (!ownerName || !shopName) {
      return NextResponse.json(
        { error: 'মালিকের নাম ও দোকানের নাম আবশ্যক।' },
        { status: 400 }
      );
    }

    if (avatarUrl !== undefined && !isValidAvatarDataUrl(avatarUrl)) {
      return NextResponse.json(
        { error: 'শুধুমাত্র PNG, JPG বা WebP ছবি (সর্বোচ্চ ৪০০ কেবি) অনুমোদিত।' },
        { status: 400 }
      );
    }

    await query(
      `UPDATE shop_settings
       SET owner_name = $1,
           shop_name = $2,
           shop_phone = $3,
           shop_address = $4,
           avatar_url = COALESCE($5, avatar_url),
           updated_at = NOW()
       WHERE id = $6`,
      [ownerName, shopName, shopPhone, shopAddress, avatarUrl ?? null, active.shopId]
    );

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('Profile update error:', err);
    return NextResponse.json({ error: 'প্রোফাইল আপডেট করা যায়নি।' }, { status: 500 });
  }
}
