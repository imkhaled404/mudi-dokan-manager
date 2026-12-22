import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { query } from '@/lib/db';

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'অনুমোদিত নয়।' }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    const supplierId = Number(id);
    const body = await req.json();
    const type: 'purchase' | 'payment' =
      body.type === 'purchase' ? 'purchase' : 'payment';
    const amount = Number(body.amount || 0);
    const dueDate = body.dueDate ? String(body.dueDate) : null;
    const note = String(body.note || '').trim();

    if (!Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json({ error: 'সঠিক টাকার পরিমাণ দিন।' }, { status: 400 });
    }

    await query(
      `INSERT INTO supplier_transactions (supplier_id, type, amount, due_date, note)
       VALUES ($1,$2,$3,$4,$5)`,
      [supplierId, type, amount, dueDate, note]
    );

    if (dueDate) {
      await query(`UPDATE suppliers SET due_date = $1 WHERE id = $2`, [
        dueDate,
        supplierId,
      ]);
    }

    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (err) {
    console.error('Supplier tx error:', err);
    return NextResponse.json({ error: 'লেনদেন সংরক্ষণ করা যায়নি।' }, { status: 500 });
  }
}
