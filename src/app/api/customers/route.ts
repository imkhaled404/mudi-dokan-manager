import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { query } from '@/lib/db';

export async function POST(req: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'অনুমোদিত নয়।' }, { status: 401 });
  }

  try {
    const body = await req.json();
    const name = String(body.name || '').trim();
    const phone = String(body.phone || '').trim();
    const address = String(body.address || '').trim();
    const openingBalance = Number(body.openingBalance || 0);
    const dueDate = body.dueDate ? String(body.dueDate) : null;

    if (!name) {
      return NextResponse.json({ error: 'ক্রেতার নাম দিন।' }, { status: 400 });
    }

    const res = await query(
      `INSERT INTO customers (name, phone, address, opening_balance, due_date)
       VALUES ($1,$2,$3,$4,$5) RETURNING id`,
      [name, phone, address, Math.max(0, openingBalance), dueDate]
    );

    return NextResponse.json({ id: res.rows[0].id }, { status: 201 });
  } catch (err) {
    console.error('Create customer error:', err);
    return NextResponse.json({ error: 'ক্রেতা যোগ করা যায়নি।' }, { status: 500 });
  }
}
