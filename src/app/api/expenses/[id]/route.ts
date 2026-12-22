import { NextResponse } from 'next/server';
import { getSession } from '@/lib/auth';
import { query } from '@/lib/db';

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'অনুমোদিত নয়।' }, { status: 401 });
  }

  try {
    const { id } = await context.params;
    await query('DELETE FROM expenses WHERE id = $1', [Number(id)]);
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error('Delete expense error:', err);
    return NextResponse.json({ error: 'খরচ মোছা যায়নি।' }, { status: 500 });
  }
}
