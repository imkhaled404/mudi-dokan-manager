import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { ensureInitialized, getPool } from '@/lib/db';

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'অনুমোদিত নয়।' }, { status: 401 });
  }

  await ensureInitialized();
  const client = await getPool().connect();

  try {
    const { id } = await context.params;
    const customerId = Number(id);
    const body = await req.json();
    const type: 'manual_due' | 'payment' =
      body.type === 'manual_due' ? 'manual_due' : 'payment';
    const amount = Number(body.amount || 0);
    const dueDate = body.dueDate ? String(body.dueDate) : null;
    const note = String(body.note || '').trim();

    if (!Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json({ error: 'সঠিক টাকার পরিমাণ দিন।' }, { status: 400 });
    }

    await client.query('BEGIN');

    await client.query(
      `INSERT INTO customer_transactions (customer_id, type, amount, due_date, note)
       VALUES ($1,$2,$3,$4,$5)`,
      [customerId, type, amount, dueDate, note]
    );

    if (type === 'manual_due' && dueDate) {
      await client.query(
        `UPDATE customers SET due_date = COALESCE(due_date, $1) WHERE id = $2`,
        [dueDate, customerId]
      );
    }

    if (type === 'payment') {
      // Allocate payment FIFO across unpaid credit sales so per-bill due_amount updates accurately
      let remaining = amount;
      const openSales = await client.query(
        `SELECT id, due_amount FROM sales
         WHERE customer_id = $1 AND due_amount > 0
         ORDER BY sale_date ASC, id ASC FOR UPDATE`,
        [customerId]
      );
      for (const s of openSales.rows) {
        if (remaining <= 0) break;
        const openDue = Number(s.due_amount);
        const applied = Math.min(openDue, remaining);
        await client.query(
          `UPDATE sales SET paid_amount = paid_amount + $1, due_amount = due_amount - $1 WHERE id = $2`,
          [applied, s.id]
        );
        remaining -= applied;
      }

      if (dueDate) {
        await client.query('UPDATE customers SET due_date = $1 WHERE id = $2', [
          dueDate,
          customerId,
        ]);
      }
    }

    await client.query('COMMIT');
    return NextResponse.json({ ok: true }, { status: 201 });
  } catch (err) {
    await client.query('ROLLBACK');
    console.error('Customer tx error:', err);
    return NextResponse.json({ error: 'লেনদেন সংরক্ষণ করা যায়নি।' }, { status: 500 });
  } finally {
    client.release();
  }
}
