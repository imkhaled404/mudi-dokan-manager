import { NextResponse } from 'next/server';
import { getActiveShopSession, hashPassword, verifyPassword } from '@/lib/auth';
import { query } from '@/lib/db';

export async function PATCH(req: Request) {
  const active = await getActiveShopSession();
  if (!active) {
    return NextResponse.json({ error: 'অনুমোদিত নয়।' }, { status: 401 });
  }

  try {
    const body = await req.json();

    if (body.action === 'change_password') {
      const currentPassword = String(body.currentPassword || '');
      const newPassword = String(body.newPassword || '');
      if (newPassword.length < 4) {
        return NextResponse.json(
          { error: 'নতুন পাসওয়ার্ড কমপক্ষে ৪ অক্ষরের হতে হবে।' },
          { status: 400 }
        );
      }

      const res = await query('SELECT id, password_hash FROM shop_settings WHERE id = $1', [
        active.shopId,
      ]);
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
      await query('UPDATE shop_settings SET password_hash = $1, updated_at = NOW() WHERE id = $2', [
        newHash,
        active.shopId,
      ]);
      return NextResponse.json({ ok: true });
    }

    const ownerName = String(body.ownerName || '').trim();
    const shopName = String(body.shopName || '').trim();
    const shopPhone = String(body.shopPhone || '').trim();
    const shopAddress = String(body.shopAddress || '').trim();
    const avatarUrl = typeof body.avatarUrl === 'string' ? body.avatarUrl : undefined;

    if (!ownerName || !shopName) {
      return NextResponse.json(
        { error: 'মালিকের নাম ও দোকানের নাম আবশ্যক।' },
        { status: 400 }
      );
    }

    if (avatarUrl !== undefined && avatarUrl.length > 600_000) {
      return NextResponse.json(
        { error: 'ছবির আকার অনেক বড়। ছোট ছবি নির্বাচন করুন।' },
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
