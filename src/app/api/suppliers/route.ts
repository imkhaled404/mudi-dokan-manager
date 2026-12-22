import { NextResponse } from 'next/server';
import { getActiveShopSession } from '@/lib/auth';
import { query } from '@/lib/db';

export async function POST(req: Request) {
  const active = await getActiveShopSession();
  if (!active) {
    return NextResponse.json({ error: 'অনুমোদিত নয়।' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const name = String(body.name || '').trim();
    const category = String(body.category || 'শস্য').trim();
    const phone = String(body.phone || '').trim();
    const address = String(body.address || '').trim();
    const openingBalance = Number(body.openingBalance || 0);
    const dueDate = body.dueDate ? String(body.dueDate) : null;

    if (!name) {
      return NextResponse.json({ error: 'সরবরাহকারীর নাম দিন।' }, { status: 400 });
    }

    const res = await query(
      `INSERT INTO suppliers (shop_id, name, category, phone, address, opening_balance, due_date)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
      [active.shopId, name, category, phone, address, Math.max(0, openingBalance), dueDate]
    );

    return NextResponse.json({ id: res.rows[0].id }, { status: 201 });
  } catch (err) {
    console.error('Create supplier error:', err);
    return NextResponse.json({ error: 'সরবরাহকারী যোগ করা যায়নি।' }, { status: 500 });
  }
}
