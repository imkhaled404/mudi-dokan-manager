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
    const scope: 'shop' | 'personal' =
      body.scope === 'personal' ? 'personal' : 'shop';
    const category = String(body.category || '').trim();
    const amount = Number(body.amount || 0);
    const note = String(body.note || '').trim();
    const expenseDate = body.expenseDate ? new Date(body.expenseDate) : new Date();

    if (!category || !Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json(
        { error: 'খরচের ধরন ও সঠিক পরিমাণ দিন।' },
        { status: 400 }
      );
    }

    const res = await query(
      `INSERT INTO expenses (shop_id, scope, category, amount, note, expense_date)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,
      [active.shopId, scope, category, amount, note, expenseDate]
    );

    return NextResponse.json({ id: res.rows[0].id }, { status: 201 });
  } catch (err) {
    console.error('Create expense error:', err);
    return NextResponse.json({ error: 'খরচ যোগ করা যায়নি।' }, { status: 500 });
  }
}
