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
    const customerId = Number(body.customerId);
    const channel = ['whatsapp', 'sms', 'copy', 'scheduled'].includes(body.channel)
      ? body.channel
      : 'whatsapp';
    const phone = String(body.phone || '').trim();
    const dueAmount = Number(body.dueAmount || 0);
    const message = String(body.message || '').trim();
    const remindFromDate = body.remindFromDate ? String(body.remindFromDate) : null;
    const status = channel === 'scheduled' ? 'scheduled' : 'sent';

    if (!customerId || !message) {
      return NextResponse.json({ error: 'ক্রেতা ও মেসেজ আবশ্যক।' }, { status: 400 });
    }

    const res = await query(
      `INSERT INTO due_reminders (customer_id, channel, phone, due_amount, message, remind_from_date, status)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
      [customerId, channel, phone, dueAmount, message, remindFromDate, status]
    );

    return NextResponse.json({ id: res.rows[0].id }, { status: 201 });
  } catch (err) {
    console.error('Create reminder error:', err);
    return NextResponse.json({ error: 'রিমাইন্ডার সংরক্ষণ করা যায়নি।' }, { status: 500 });
  }
}
