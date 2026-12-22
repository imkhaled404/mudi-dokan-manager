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
    const category = String(body.category || 'শস্য').trim();
    const phone = String(body.phone || '').trim();
    const address = String(body.address || '').trim();
    const dueDate = body.dueDate ? String(body.dueDate) : null;

    if (!name) {
      return NextResponse.json({ error: 'সরবরাহকারীর নাম দিন।' }, { status: 400 });
    }

    await query(
      `UPDATE suppliers SET name = $1, category = $2, phone = $3, address = $4, due_date = $5 WHERE id = $6 AND shop_id = $7`,
      [name, category, phone, address, dueDate, Number(id), active.shopId]
    );

    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('Update supplier error:', err);
    return NextResponse.json({ error: 'সরবরাহকারী আপডেট করা যায়নি।' }, { status: 500 });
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
    await query('DELETE FROM suppliers WHERE id = $1 AND shop_id = $2', [
      Number(id),
      active.shopId,
    ]);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('Delete supplier error:', err);
    return NextResponse.json({ error: 'সরবরাহকারী মোছা যায়নি।' }, { status: 500 });
  }
}
