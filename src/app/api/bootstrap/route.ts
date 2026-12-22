import { NextResponse } from 'next/server';
import { getActiveShopSession } from '@/lib/auth';
import { query } from '@/lib/db';
import { getEffectivePlan, type PlanCode } from '@/lib/plans';
import type {
  BootstrapData,
  Customer,
  CustomerTransaction,
  DueReminder,
  Expense,
  Product,
  Sale,
  SaleItem,
  ShopProfile,
  SubscriptionPayment,
  Supplier,
  SupplierTransaction,
} from '@/lib/types';

export async function GET() {
  const active = await getActiveShopSession();
  if (!active) {
    return NextResponse.json({ error: 'অনুমোদিত নয়।' }, { status: 401 });
  }

  const shopId = active.shopId;

  try {
    const [
      settingsRes,
      productsRes,
      salesRes,
      saleItemsRes,
      customersRes,
      custTxRes,
      suppliersRes,
      supTxRes,
      expensesRes,
      remindersRes,
      subPaymentsRes,
    ] = await Promise.all([
      query(
        `SELECT id, username, owner_name, owner_role, shop_name, shop_phone, shop_address, avatar_url,
                plan_code, enforce_limit, status, billing_status, next_billing_date
         FROM shop_settings WHERE id = $1 LIMIT 1`,
        [shopId]
      ),
      query(`SELECT * FROM products WHERE shop_id = $1 ORDER BY id ASC`, [shopId]),
      query(
        `SELECT s.*, c.name AS customer_name, c.phone AS customer_phone
         FROM sales s
         LEFT JOIN customers c ON c.id = s.customer_id
         WHERE s.shop_id = $1
         ORDER BY s.sale_date DESC, s.id DESC`,
        [shopId]
      ),
      query(
        `SELECT si.* FROM sale_items si
         INNER JOIN sales s ON s.id = si.sale_id
         WHERE s.shop_id = $1
         ORDER BY si.id ASC`,
        [shopId]
      ),
      query(`SELECT * FROM customers WHERE shop_id = $1 ORDER BY id ASC`, [shopId]),
      query(
        `SELECT * FROM customer_transactions WHERE shop_id = $1 ORDER BY tx_date DESC, id DESC`,
        [shopId]
      ),
      query(`SELECT * FROM suppliers WHERE shop_id = $1 ORDER BY name ASC`, [shopId]),
      query(
        `SELECT * FROM supplier_transactions WHERE shop_id = $1 ORDER BY tx_date DESC, id DESC`,
        [shopId]
      ),
      query(
        `SELECT * FROM expenses WHERE shop_id = $1 ORDER BY expense_date DESC, id DESC`,
        [shopId]
      ),
      query(
        `SELECT r.*, c.name AS customer_name
         FROM due_reminders r
         LEFT JOIN customers c ON c.id = r.customer_id
         WHERE r.shop_id = $1
         ORDER BY r.created_at DESC, r.id DESC`,
        [shopId]
      ),
      query(
        `SELECT * FROM subscription_payments WHERE shop_id = $1 ORDER BY paid_at DESC, id DESC`,
        [shopId]
      ),
    ]);

    if (settingsRes.rows.length === 0) {
      return NextResponse.json({ error: 'দোকান পাওয়া যায়নি।' }, { status: 404 });
    }

    const sRow = settingsRes.rows[0];
    if (sRow.status === 'suspended' && !active.isImpersonating) {
      return NextResponse.json({ error: 'অ্যাকাউন্ট স্থগিত আছে।' }, { status: 403 });
    }

    const customerCount = customersRes.rows.length;
    const planCode = (sRow.plan_code || 'free') as PlanCode;
    const enforceLimit = Boolean(sRow.enforce_limit);
    const effPlan = getEffectivePlan({ planCode, enforceLimit, customerCount });

    const profile: ShopProfile = {
      id: sRow.id,
      shopId: sRow.id,
      username: sRow.username,
      ownerName: sRow.owner_name,
      ownerRole: sRow.owner_role,
      shopName: sRow.shop_name,
      shopPhone: sRow.shop_phone,
      shopAddress: sRow.shop_address,
      avatarUrl: sRow.avatar_url,
      planCode,
      enforceLimit,
      status: sRow.status,
      billingStatus: effPlan.monthlyFee === 0 ? 'free' : sRow.billing_status,
      nextBillingDate: sRow.next_billing_date
        ? new Date(sRow.next_billing_date).toISOString().slice(0, 10)
        : null,
      customerCount,
      effectiveMonthlyFee: effPlan.monthlyFee,
      effectivePlanCode: effPlan.code,
      effectivePlanName: effPlan.nameBn,
      maxCustomers: enforceLimit ? effPlan.maxCustomers : null,
      isImpersonating: active.isImpersonating,
    };

    const products: Product[] = productsRes.rows.map((r) => ({
      id: r.id,
      name: r.name,
      category: r.category,
      unit: r.unit,
      costPrice: Number(r.cost_price),
      sellPrice: Number(r.sell_price),
      stock: Number(r.stock),
      alertThreshold: Number(r.alert_threshold),
      createdAt: new Date(r.created_at).toISOString(),
    }));

    const itemsBySale = new Map<number, SaleItem[]>();
    for (const r of saleItemsRes.rows) {
      const item: SaleItem = {
        id: r.id,
        saleId: r.sale_id,
        productId: r.product_id,
        productName: r.product_name,
        unit: r.unit,
        qty: Number(r.qty),
        costPrice: Number(r.cost_price),
        sellPrice: Number(r.sell_price),
        lineTotal: Number(r.line_total),
      };
      const list = itemsBySale.get(item.saleId) || [];
      list.push(item);
      itemsBySale.set(item.saleId, list);
    }

    const sales: Sale[] = salesRes.rows.map((r) => ({
      id: r.id,
      billNo: r.bill_no,
      paymentType: r.payment_type,
      customerId: r.customer_id,
      customerName: r.customer_name || null,
      customerPhone: r.customer_phone || null,
      dueDate: r.due_date ? new Date(r.due_date).toISOString().slice(0, 10) : null,
      subtotal: Number(r.subtotal),
      totalCost: Number(r.total_cost),
      profit: Number(r.profit),
      paidAmount: Number(r.paid_amount),
      dueAmount: Number(r.due_amount),
      note: r.note || '',
      saleDate: new Date(r.sale_date).toISOString(),
      items: itemsBySale.get(r.id) || [],
    }));

    const customerTransactions: CustomerTransaction[] = custTxRes.rows.map((r) => ({
      id: r.id,
      customerId: r.customer_id,
      type: r.type,
      amount: Number(r.amount),
      dueDate: r.due_date ? new Date(r.due_date).toISOString().slice(0, 10) : null,
      note: r.note || '',
      txDate: new Date(r.tx_date).toISOString(),
    }));

    const dueReminders: DueReminder[] = remindersRes.rows.map((r) => ({
      id: r.id,
      customerId: r.customer_id,
      customerName: r.customer_name || '',
      channel: r.channel,
      phone: r.phone || '',
      dueAmount: Number(r.due_amount),
      message: r.message,
      remindFromDate: r.remind_from_date
        ? new Date(r.remind_from_date).toISOString().slice(0, 10)
        : null,
      status: r.status,
      createdAt: new Date(r.created_at).toISOString(),
    }));

    const customers: Customer[] = customersRes.rows.map((r) => {
      const custSales = sales.filter(
        (s) => s.customerId === r.id && s.paymentType === 'due'
      );
      const custTxs = customerTransactions.filter((t) => t.customerId === r.id);
      const salesDueSum = custSales.reduce((acc, s) => acc + s.subtotal, 0);
      const manualDueSum = custTxs
        .filter((t) => t.type === 'manual_due')
        .reduce((acc, t) => acc + t.amount, 0);
      const paymentSum = custTxs
        .filter((t) => t.type === 'payment')
        .reduce((acc, t) => acc + t.amount, 0);

      const currentDue = Math.max(
        0,
        Number(r.opening_balance) + salesDueSum + manualDueSum - paymentSum
      );

      const lastPayment = custTxs.find((t) => t.type === 'payment');
      const lastRem = dueReminders.find((rem) => rem.customerId === r.id);

      return {
        id: r.id,
        name: r.name,
        phone: r.phone || '',
        address: r.address || '',
        openingBalance: Number(r.opening_balance),
        dueDate: r.due_date ? new Date(r.due_date).toISOString().slice(0, 10) : null,
        currentDue,
        lastPaymentAmount: lastPayment ? lastPayment.amount : null,
        lastPaymentDate: lastPayment ? lastPayment.txDate : null,
        lastReminderAt: lastRem ? lastRem.createdAt : null,
        lastReminderChannel: lastRem ? lastRem.channel : null,
        createdAt: new Date(r.created_at).toISOString(),
      };
    });

    const supplierTransactions: SupplierTransaction[] = supTxRes.rows.map((r) => ({
      id: r.id,
      supplierId: r.supplier_id,
      type: r.type,
      amount: Number(r.amount),
      dueDate: r.due_date ? new Date(r.due_date).toISOString().slice(0, 10) : null,
      note: r.note || '',
      txDate: new Date(r.tx_date).toISOString(),
    }));

    const suppliers: Supplier[] = suppliersRes.rows.map((r) => {
      const sTxs = supplierTransactions.filter((t) => t.supplierId === r.id);
      const purchaseSum = sTxs
        .filter((t) => t.type === 'purchase')
        .reduce((acc, t) => acc + t.amount, 0);
      const paymentSum = sTxs
        .filter((t) => t.type === 'payment')
        .reduce((acc, t) => acc + t.amount, 0);
      const currentBalance = Math.max(
        0,
        Number(r.opening_balance) + purchaseSum - paymentSum
      );
      const lastPayment = sTxs.find((t) => t.type === 'payment');

      return {
        id: r.id,
        name: r.name,
        category: r.category,
        phone: r.phone || '',
        address: r.address || '',
        openingBalance: Number(r.opening_balance),
        dueDate: r.due_date ? new Date(r.due_date).toISOString().slice(0, 10) : null,
        currentBalance,
        lastPaymentAmount: lastPayment ? lastPayment.amount : null,
        lastPaymentDate: lastPayment ? lastPayment.txDate : null,
        createdAt: new Date(r.created_at).toISOString(),
      };
    });

    const expenses: Expense[] = expensesRes.rows.map((r) => ({
      id: r.id,
      scope: r.scope,
      category: r.category,
      amount: Number(r.amount),
      note: r.note || '',
      expenseDate: new Date(r.expense_date).toISOString(),
    }));

    const subscriptionPayments: SubscriptionPayment[] = subPaymentsRes.rows.map((r) => ({
      id: r.id,
      shopId: r.shop_id,
      planCode: r.plan_code,
      amount: Number(r.amount),
      billingMonth: r.billing_month,
      method: r.method,
      note: r.note || '',
      paidAt: new Date(r.paid_at).toISOString(),
    }));

    const [platformRes, payReqRes] = await Promise.all([
      query(`SELECT * FROM platform_settings WHERE id = 1 LIMIT 1`),
      query(
        `SELECT * FROM payment_requests WHERE shop_id = $1 ORDER BY created_at DESC, id DESC LIMIT 30`,
        [shopId]
      ),
    ]);

    const pRow = platformRes.rows[0] || {};
    const platformSettings = {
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

    const paymentRequests = payReqRes.rows.map((r) => ({
      id: r.id,
      shopId: r.shop_id,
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

    const data: BootstrapData = {
      profile,
      products,
      sales,
      customers,
      customerTransactions,
      suppliers,
      supplierTransactions,
      expenses,
      dueReminders,
      subscriptionPayments,
      platformSettings,
      paymentRequests,
    };

    return NextResponse.json(data);
  } catch (err) {
    console.error('Bootstrap error:', err);
    return NextResponse.json({ error: 'ডেটা লোড করা যায়নি।' }, { status: 500 });
  }
}
