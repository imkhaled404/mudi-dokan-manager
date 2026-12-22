import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { query } from '@/lib/db';

export async function GET() {
  try {
    const session = await getSession();
    if (!session) {
      return NextResponse.json({ authenticated: false });
    }

    if (session.role === 'super_admin') {
      const saRes = await query(
        'SELECT id, username, full_name FROM super_admins WHERE id = $1 LIMIT 1',
        [session.userId]
      );
      if (saRes.rows.length === 0) {
        return NextResponse.json({ authenticated: false });
      }
      const admin = saRes.rows[0];
      return NextResponse.json({
        authenticated: true,
        role: 'super_admin',
        impersonatingShopId: session.impersonatingShopId || null,
        admin: {
          id: admin.id,
          username: admin.username,
          fullName: admin.full_name,
        },
      });
    }

    const shopId = session.shopId || session.userId;
    const shopRes = await query(
      `SELECT id, username, owner_name, owner_role, shop_name, status
       FROM shop_settings WHERE id = $1 LIMIT 1`,
      [shopId]
    );
    if (shopRes.rows.length === 0 || shopRes.rows[0].status === 'suspended') {
      return NextResponse.json({ authenticated: false });
    }

    return NextResponse.json({
      authenticated: true,
      role: 'shop',
      shopId: shopRes.rows[0].id,
      shopName: shopRes.rows[0].shop_name,
    });
  } catch (err) {
    console.error('Auth me error:', err);
    return NextResponse.json({ authenticated: false }, { status: 500 });
  }
}
