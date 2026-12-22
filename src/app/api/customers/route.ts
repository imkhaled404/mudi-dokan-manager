import { NextResponse } from 'next/server';
import { getActiveShopSession } from '@/lib/auth';
import { query } from '@/lib/db';
import {
  getNextUpgradePlan,
  getPlanByCode,
  getPlanForCustomerCount,
  type PlanCode,
} from '@/lib/plans';
import { formatTaka, toBnDigits } from '@/lib/format';

export async function POST(req: Request) {
  const active = await getActiveShopSession();
  if (!active) {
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

    // Check SaaS customer limit for this shop
    const [shopRes, countRes] = await Promise.all([
      query(
        'SELECT plan_code, enforce_limit, billing_status FROM shop_settings WHERE id = $1 LIMIT 1',
        [active.shopId]
      ),
      query('SELECT COUNT(*)::int AS cnt FROM customers WHERE shop_id = $1', [active.shopId]),
    ]);

    const shopRow = shopRes.rows[0];
    const currentCount = Number(countRes.rows[0].cnt || 0);
    const planCode = (shopRow?.plan_code || 'free') as PlanCode;
    const enforceLimit = Boolean(shopRow?.enforce_limit);
    const currentPlan = getPlanByCode(planCode);

    if (enforceLimit && currentPlan.maxCustomers !== null && currentCount >= currentPlan.maxCustomers) {
      const nextPlan = getNextUpgradePlan(planCode);
      const upgradeHint = nextPlan
        ? ` পরবর্তী "${nextPlan.nameBn}" প্যাকেজে (${nextPlan.rangeLabelBn}, মাসিক ${formatTaka(nextPlan.monthlyFee)}) আপগ্রেড করতে সুপার অ্যাডমিনের সাথে যোগাযোগ করুন।`
        : '';
      return NextResponse.json(
        {
          error: `আপনার বর্তমান "${currentPlan.nameBn}" প্যাকেজের সীমা (${toBnDigits(currentPlan.maxCustomers)} জন ক্রেতা) পূর্ণ হয়েছে।${upgradeHint}`,
        },
        { status: 403 }
      );
    }

    const res = await query(
      `INSERT INTO customers (shop_id, name, phone, address, opening_balance, due_date)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,
      [active.shopId, name, phone, address, Math.max(0, openingBalance), dueDate]
    );

    // If auto-tier mode (enforceLimit === false), auto-bump plan_code when customer count crosses a tier boundary
    if (!enforceLimit) {
      const newCount = currentCount + 1;
      const tierForCount = getPlanForCustomerCount(newCount);
      if (tierForCount.monthlyFee > currentPlan.monthlyFee) {
        await query(
          `UPDATE shop_settings
           SET plan_code = $1,
               billing_status = CASE WHEN billing_status = 'free' THEN 'due' ELSE billing_status END,
               updated_at = NOW()
           WHERE id = $2`,
          [tierForCount.code, active.shopId]
        );
      }
    }

    return NextResponse.json({ id: res.rows[0].id }, { status: 201 });
  } catch (err) {
    console.error('Create customer error:', err);
    return NextResponse.json({ error: 'ক্রেতা যোগ করা যায়নি।' }, { status: 500 });
  }
}
