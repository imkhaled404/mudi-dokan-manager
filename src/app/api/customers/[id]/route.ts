import { NextResponse } from 'next/server';
import { getActiveShopSession } from '@/lib/auth';
import { query } from '@/lib/db';

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const active = await getActiveShopSession();
  if (!active) {
    return NextResponse.json({ error: 'অনুমোদিত নয়।' }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    const body = await req.json();
    const name = String(body.name || '').trim();
    const phone = String(body.phone || '').trim();
    const address = String(body.address || '').trim();
    const dueDate = body.dueDate ? String(body.dueDate) : null;

    if (!name) {
      return NextResponse.json({ error: 'ক্রেতার নাম দিন।' }, { status: 400 });
    }

    await query(
      `UPDATE customers SET name = $1, phone = $2, address = $3, due_date = $4 WHERE id = $5 AND shop_id = $6`,
      [name, phone, address, dueDate, Number(id), active.shopId]
    );

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('Update customer error:', err);
    return NextResponse.json({ error: 'ক্রেতা আপডেট করা যায়নি।' }, { status: 500 });
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const active = await getActiveShopSession();
  if (!active) {
    return NextResponse.json({ error: 'অনুমোদিত নয়।' }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    await query('DELETE FROM customers WHERE id = $1 AND shop_id = $2', [
      Number(id),
      active.shopId,
    ]);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('Delete customer error:', err);
    return NextResponse.json({ error: 'ক্রেতা মোছা যায়নি।' }, { status: 500 });
  }
}
