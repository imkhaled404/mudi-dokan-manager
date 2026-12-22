import { NextResponse } from 'next/server';
import { getSuperAdminSession } from '@/lib/auth';
import { query } from '@/lib/db';
import { getEffectivePlan, type PlanCode } from '@/lib/plans';
import type {
  AdminOverviewData,
  AdminShopSummary,
  AuditLogEntry,
  PaymentRequest,
  PlatformPaymentSettings,
  SubscriptionPayment,
} from '@/lib/types';

export async function GET() {
  const adminSession = await getSuperAdminSession();
  if (!adminSession) {
    return NextResponse.json({ error: 'সুপার অ্যাডমিন অনুমতি প্রয়োজন।' }, { status: 403 });
  }

  try {
    const [adminRes, shopsRes, paymentsRes, platformRes, payReqRes, regRes, auditRes] = await Promise.all([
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
      query(`SELECT * FROM platform_settings WHERE id = 1 LIMIT 1`),
      query(`
        SELECT pr.*, s.shop_name, s.owner_name
        FROM payment_requests pr
        LEFT JOIN shop_settings s ON s.id = pr.shop_id
        ORDER BY CASE WHEN pr.status = 'pending' THEN 0 ELSE 1 END, pr.created_at DESC
        LIMIT 100
      `),
      query(`
        SELECT id, shop_name, owner_name, shop_phone, shop_address, desired_username,
               selected_plan_code, reg_fee, plan_fee, total_payable, payment_method,
               sender_phone, trx_id, note, status, admin_note,
               created_shop_id, created_at, reviewed_at
        FROM shop_registrations
        ORDER BY CASE WHEN status = 'pending' THEN 0 ELSE 1 END, created_at DESC
        LIMIT 100
      `),
      query(`
        SELECT * FROM audit_logs
        ORDER BY created_at DESC, id DESC
        LIMIT 50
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

    const pRow = platformRes.rows[0] || {};
    const platformSettings: PlatformPaymentSettings = {
      bkashNumber: pRow.bkash_number || '01700-000000',
      bkashType: pRow.bkash_type || 'পার্সোনাল (Send Money)',
      nagadNumber: pRow.nagad_number || '01800-000000',
      nagadType: pRow.nagad_type || 'পার্সোনাল (Send Money)',
      rocketNumber: pRow.rocket_number || '',
      supportPhone: pRow.support_phone || '01700-000000',
      paymentInstruction:
        pRow.payment_instruction ||
        'বিকাশ বা নগদে নির্ধারিত মাসিক ফি পাঠিয়ে নিচে আপনার প্রেরক নম্বর ও ট্রানজেকশন আইডি (TrxID) জমা দিন।',
      registrationFee: Number(pRow.registration_fee ?? 100),
    };

    const paymentRequests: PaymentRequest[] = payReqRes.rows.map((r) => ({
      id: r.id,
      shopId: r.shop_id,
      shopName: r.shop_name || '',
      ownerName: r.owner_name || '',
      planCode: r.plan_code,
      amount: Number(r.amount),
      billingMonth: r.billing_month,
      method: r.method,
      senderPhone: r.sender_phone,
      trxId: r.trx_id,
      note: r.note || '',
      status: r.status,
      adminNote: r.admin_note || '',
      createdAt: new Date(r.created_at).toISOString(),
      reviewedAt: r.reviewed_at ? new Date(r.reviewed_at).toISOString() : null,
    }));

    const shopRegistrations = regRes.rows.map((r) => {
      const regFee = Number(r.reg_fee ?? 100);
      const planFee = Number(r.plan_fee ?? 0);
      const totalPayable = Number(r.total_payable ?? regFee + planFee);
      return {
        id: r.id,
        shopName: r.shop_name,
        ownerName: r.owner_name,
        shopPhone: r.shop_phone,
        shopAddress: r.shop_address || '',
        desiredUsername: r.desired_username,
        selectedPlanCode: (r.selected_plan_code || 'free') as PlanCode,
        regFee,
        planFee,
        totalPayable,
        paymentMethod: r.payment_method,
        senderPhone: r.sender_phone,
        trxId: r.trx_id,
        note: r.note || '',
        status: r.status as 'pending' | 'approved' | 'rejected',
        adminNote: r.admin_note || '',
        createdShopId: r.created_shop_id,
        createdAt: new Date(r.created_at).toISOString(),
        reviewedAt: r.reviewed_at ? new Date(r.reviewed_at).toISOString() : null,
      };
    });

    const auditLogs: AuditLogEntry[] = auditRes.rows.map((r) => ({
      id: r.id,
      actorRole: r.actor_role,
      actorName: r.actor_name,
      shopId: r.shop_id,
      action: r.action,
      detail: r.detail || '',
      ipAddress: r.ip_address || '',
      createdAt: new Date(r.created_at).toISOString(),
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
    const pendingRequestsCount = paymentRequests.filter((r) => r.status === 'pending').length;
    const pendingRegistrationsCount = shopRegistrations.filter(
      (r) => r.status === 'pending'
    ).length;

    const payload: AdminOverviewData = {
      admin: {
        id: adminRow.id,
        username: adminRow.username,
        fullName: adminRow.full_name,
      },
      shops,
      payments,
      platformSettings,
      paymentRequests,
      shopRegistrations,
      auditLogs,
      stats: {
        totalShops: shops.length,
        activeShops: activeShops.length,
        suspendedShops: shops.length - activeShops.length,
        totalCustomers,
        estimatedMrr,
        collectedThisMonth,
        dueShopsCount,
        pendingRequestsCount,
        pendingRegistrationsCount,
      },
    };

    return NextResponse.json(payload);
  } catch (err) {
    console.error('Admin overview error:', err);
    return NextResponse.json({ error: 'সুপার অ্যাডমিন ডেটা লোড করা যায়নি।' }, { status: 500 });
  }
}
