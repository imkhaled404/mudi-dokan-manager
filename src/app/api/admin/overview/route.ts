import { NextResponse } from 'next/server';
import { getSuperAdminSession } from '@/lib/auth';
import { query } from '@/lib/db';
import { getEffectivePlan, type PlanCode } from '@/lib/plans';
import type { AdminOverviewData, AdminShopSummary, SubscriptionPayment } from '@/lib/types';

export async function GET() {
  const adminSession = await getSuperAdminSession();
  if (!adminSession) {
    return NextResponse.json({ error: 'সুপার অ্যাডমিন অনুমতি প্রয়োজন।' }, { status: 403 });
  }

  try {
    const [adminRes, shopsRes, paymentsRes] = await Promise.all([
      query('SELECT id, username, full_name FROM super_admins WHERE id = $1 LIMIT 1', [
        adminSession.userId,
      ]),
      query(`
        SELECT
          s.id, s.username, s.shop_name, s.owner_name, s.shop_phone, s.shop_address,
          s.plan_code, s.enforce_limit, s.status, s.billing_status, s.next_billing_date, s.created_at,
          COALESCE(c.cnt, 0)::int AS customer_count,
          COALESCE(p.cnt, 0)::int AS product_count,
          COALESCE(sl.cnt, 0)::int AS sales_count,
          COALESCE(sl.total_sales, 0)::numeric AS total_sales_amount,
          sp.last_paid_at
        FROM shop_settings s
        LEFT JOIN (SELECT shop_id, COUNT(*) AS cnt FROM customers GROUP BY shop_id) c ON c.shop_id = s.id
        LEFT JOIN (SELECT shop_id, COUNT(*) AS cnt FROM products GROUP BY shop_id) p ON p.shop_id = s.id
        LEFT JOIN (SELECT shop_id, COUNT(*) AS cnt, SUM(subtotal) AS total_sales FROM sales GROUP BY shop_id) sl ON sl.shop_id = s.id
        LEFT JOIN (SELECT shop_id, MAX(paid_at) AS last_paid_at FROM subscription_payments GROUP BY shop_id) sp ON sp.shop_id = s.id
        ORDER BY s.id DESC
      `),
      query(`
        SELECT sp.*, s.shop_name, s.owner_name
        FROM subscription_payments sp
        LEFT JOIN shop_settings s ON s.id = sp.shop_id
        ORDER BY sp.paid_at DESC, sp.id DESC
        LIMIT 200
      `),
    ]);

    const adminRow = adminRes.rows[0];
    const shops: AdminShopSummary[] = shopsRes.rows.map((r) => {
      const planCode = (r.plan_code || 'free') as PlanCode;
      const enforceLimit = Boolean(r.enforce_limit);
      const customerCount = Number(r.customer_count || 0);
      const eff = getEffectivePlan({ planCode, enforceLimit, customerCount });

      return {
        id: r.id,
        username: r.username,
        shopName: r.shop_name,
        ownerName: r.owner_name,
        shopPhone: r.shop_phone || '',
        shopAddress: r.shop_address || '',
        planCode,
        effectivePlanCode: eff.code,
        effectivePlanName: eff.nameBn,
        monthlyFee: eff.monthlyFee,
        maxCustomers: enforceLimit ? eff.maxCustomers : null,
        enforceLimit,
        status: r.status === 'suspended' ? 'suspended' : 'active',
        billingStatus: eff.monthlyFee === 0 ? 'free' : r.billing_status || 'due',
        nextBillingDate: r.next_billing_date
          ? new Date(r.next_billing_date).toISOString().slice(0, 10)
          : null,
        customerCount,
        productCount: Number(r.product_count || 0),
        salesCount: Number(r.sales_count || 0),
        totalSalesAmount: Number(r.total_sales_amount || 0),
        lastPaidAt: r.last_paid_at ? new Date(r.last_paid_at).toISOString() : null,
        createdAt: new Date(r.created_at).toISOString(),
      };
    });

    const payments: SubscriptionPayment[] = paymentsRes.rows.map((r) => ({
      id: r.id,
      shopId: r.shop_id,
      shopName: r.shop_name || '',
      ownerName: r.owner_name || '',
      planCode: r.plan_code,
      amount: Number(r.amount),
      billingMonth: r.billing_month,
      method: r.method,
      note: r.note || '',
      paidAt: new Date(r.paid_at).toISOString(),
    }));

    const now = new Date();
    const collectedThisMonth = payments
      .filter((p) => {
        const d = new Date(p.paidAt);
        return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
      })
      .reduce((acc, p) => acc + p.amount, 0);

    const activeShops = shops.filter((s) => s.status === 'active');
    const estimatedMrr = activeShops.reduce((acc, s) => acc + s.monthlyFee, 0);
    const totalCustomers = shops.reduce((acc, s) => acc + s.customerCount, 0);
    const dueShopsCount = activeShops.filter(
      (s) => s.monthlyFee > 0 && s.billingStatus !== 'paid'
    ).length;

    const payload: AdminOverviewData = {
      admin: {
        id: adminRow.id,
        username: adminRow.username,
        fullName: adminRow.full_name,
      },
      shops,
      payments,
      stats: {
        totalShops: shops.length,
        activeShops: activeShops.length,
        suspendedShops: shops.length - activeShops.length,
        totalCustomers,
        estimatedMrr,
        collectedThisMonth,
        dueShopsCount,
      },
    };

    return NextResponse.json(payload);
  } catch (err) {
    console.error('Admin overview error:', err);
    return NextResponse.json({ error: 'সুপার অ্যাডমিন ডেটা লোড করা যায়নি।' }, { status: 500 });
  }
}
