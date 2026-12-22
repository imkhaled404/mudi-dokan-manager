import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { query } from '@/lib/db';

export async function GET() {
  try {
    // Also expose shop_name for login screen branding even when logged out
    const shopRes = await query(
      `SELECT id, username, owner_name, owner_role, shop_name, shop_phone, shop_address, avatar_url
       FROM shop_settings ORDER BY id ASC LIMIT 1`
    );
    const shop = shopRes.rows[0];
    const session = await getSession();

    if (!session || !shop) {
      return NextResponse.json({
        authenticated: false,
        shopName: shop?.shop_name || 'রহিম গ্রোসারি',
      });
    }

    return NextResponse.json({
      authenticated: true,
      profile: {
        id: shop.id,
        username: shop.username,
        ownerName: shop.owner_name,
        ownerRole: shop.owner_role,
        shopName: shop.shop_name,
        shopPhone: shop.shop_phone,
        shopAddress: shop.shop_address,
        avatarUrl: shop.avatar_url,
      },
    });
  } catch (err) {
    console.error('Auth me error:', err);
    return NextResponse.json({ authenticated: false, shopName: 'রহিম গ্রোসারি' }, { status: 500 });
  }
}
