import { Pool, QueryResultRow } from 'pg';
import bcrypt from 'bcryptjs';

const globalForPg = globalThis as unknown as {
  pgPool?: Pool;
  schemaInitialized?: Promise<void>;
};

export function getPool(): Pool {
  if (!globalForPg.pgPool) {
    const connectionString = process.env.DATABASE_URL;
    if (!connectionString) {
      throw new Error('DATABASE_URL environment variable is not configured');
    }
    globalForPg.pgPool = new Pool({
      connectionString,
      ssl: connectionString.includes('localhost') ? undefined : { rejectUnauthorized: false },
      max: 10,
    });
  }
  return globalForPg.pgPool;
}

export async function query<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params?: unknown[]
) {
  await ensureInitialized();
  return getPool().query<T>(text, params);
}

export async function ensureInitialized(): Promise<void> {
  if (!globalForPg.schemaInitialized) {
    globalForPg.schemaInitialized = initSchemaAndSeed().catch((err) => {
      globalForPg.schemaInitialized = undefined;
      throw err;
    });
  }
  return globalForPg.schemaInitialized;
}

async function initSchemaAndSeed(): Promise<void> {
  const pool = getPool();

  // 1. Core SaaS tables + existing shop tables
  await pool.query(`
    CREATE TABLE IF NOT EXISTS super_admins (
      id SERIAL PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      full_name TEXT NOT NULL DEFAULT 'সুপার অ্যাডমিন',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS shop_settings (
      id SERIAL PRIMARY KEY,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      owner_name TEXT NOT NULL DEFAULT 'রহিম উদ্দিন',
      owner_role TEXT NOT NULL DEFAULT 'মালিক',
      shop_name TEXT NOT NULL DEFAULT 'রহিম গ্রোসারি',
      shop_phone TEXT NOT NULL DEFAULT '01711-223344',
      shop_address TEXT NOT NULL DEFAULT 'মিরপুর-১০, ঢাকা',
      avatar_url TEXT NOT NULL DEFAULT '',
      plan_code TEXT NOT NULL DEFAULT 'free',
      enforce_limit BOOLEAN NOT NULL DEFAULT TRUE,
      status TEXT NOT NULL DEFAULT 'active',
      billing_status TEXT NOT NULL DEFAULT 'free',
      next_billing_date DATE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS subscription_payments (
      id SERIAL PRIMARY KEY,
      shop_id INT NOT NULL REFERENCES shop_settings(id) ON DELETE CASCADE,
      plan_code TEXT NOT NULL,
      amount NUMERIC(12,2) NOT NULL DEFAULT 0,
      billing_month TEXT NOT NULL,
      method TEXT NOT NULL DEFAULT 'নগদ',
      note TEXT NOT NULL DEFAULT '',
      paid_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS products (
      id SERIAL PRIMARY KEY,
      shop_id INT NOT NULL DEFAULT 1 REFERENCES shop_settings(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      unit TEXT NOT NULL DEFAULT 'কেজি',
      cost_price NUMERIC(12,2) NOT NULL DEFAULT 0,
      sell_price NUMERIC(12,2) NOT NULL DEFAULT 0,
      stock NUMERIC(12,2) NOT NULL DEFAULT 0,
      alert_threshold NUMERIC(12,2) NOT NULL DEFAULT 10,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS customers (
      id SERIAL PRIMARY KEY,
      shop_id INT NOT NULL DEFAULT 1 REFERENCES shop_settings(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      phone TEXT NOT NULL DEFAULT '',
      address TEXT NOT NULL DEFAULT '',
      opening_balance NUMERIC(12,2) NOT NULL DEFAULT 0,
      due_date DATE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS suppliers (
      id SERIAL PRIMARY KEY,
      shop_id INT NOT NULL DEFAULT 1 REFERENCES shop_settings(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'শস্য',
      phone TEXT NOT NULL DEFAULT '',
      address TEXT NOT NULL DEFAULT '',
      opening_balance NUMERIC(12,2) NOT NULL DEFAULT 0,
      due_date DATE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS sales (
      id SERIAL PRIMARY KEY,
      shop_id INT NOT NULL DEFAULT 1 REFERENCES shop_settings(id) ON DELETE CASCADE,
      bill_no INT NOT NULL,
      payment_type TEXT NOT NULL CHECK (payment_type IN ('cash', 'due')),
      customer_id INT REFERENCES customers(id) ON DELETE SET NULL,
      due_date DATE,
      subtotal NUMERIC(12,2) NOT NULL DEFAULT 0,
      total_cost NUMERIC(12,2) NOT NULL DEFAULT 0,
      profit NUMERIC(12,2) NOT NULL DEFAULT 0,
      paid_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
      due_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
      note TEXT NOT NULL DEFAULT '',
      sale_date TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS sale_items (
      id SERIAL PRIMARY KEY,
      sale_id INT NOT NULL REFERENCES sales(id) ON DELETE CASCADE,
      product_id INT REFERENCES products(id) ON DELETE SET NULL,
      product_name TEXT NOT NULL,
      unit TEXT NOT NULL DEFAULT 'কেজি',
      qty NUMERIC(12,2) NOT NULL,
      cost_price NUMERIC(12,2) NOT NULL,
      sell_price NUMERIC(12,2) NOT NULL,
      line_total NUMERIC(12,2) NOT NULL
    );

    CREATE TABLE IF NOT EXISTS stock_movements (
      id SERIAL PRIMARY KEY,
      shop_id INT NOT NULL DEFAULT 1 REFERENCES shop_settings(id) ON DELETE CASCADE,
      product_id INT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
      supplier_id INT REFERENCES suppliers(id) ON DELETE SET NULL,
      type TEXT NOT NULL CHECK (type IN ('receive', 'adjust', 'sale')),
      qty_change NUMERIC(12,2) NOT NULL,
      unit_cost NUMERIC(12,2) NOT NULL DEFAULT 0,
      total_cost NUMERIC(12,2) NOT NULL DEFAULT 0,
      note TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS customer_transactions (
      id SERIAL PRIMARY KEY,
      shop_id INT NOT NULL DEFAULT 1 REFERENCES shop_settings(id) ON DELETE CASCADE,
      customer_id INT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
      type TEXT NOT NULL CHECK (type IN ('manual_due', 'payment')),
      amount NUMERIC(12,2) NOT NULL,
      due_date DATE,
      note TEXT NOT NULL DEFAULT '',
      tx_date TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS supplier_transactions (
      id SERIAL PRIMARY KEY,
      shop_id INT NOT NULL DEFAULT 1 REFERENCES shop_settings(id) ON DELETE CASCADE,
      supplier_id INT NOT NULL REFERENCES suppliers(id) ON DELETE CASCADE,
      type TEXT NOT NULL CHECK (type IN ('purchase', 'payment')),
      amount NUMERIC(12,2) NOT NULL,
      due_date DATE,
      note TEXT NOT NULL DEFAULT '',
      tx_date TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS expenses (
      id SERIAL PRIMARY KEY,
      shop_id INT NOT NULL DEFAULT 1 REFERENCES shop_settings(id) ON DELETE CASCADE,
      scope TEXT NOT NULL CHECK (scope IN ('shop', 'personal')),
      category TEXT NOT NULL,
      amount NUMERIC(12,2) NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      expense_date TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS due_reminders (
      id SERIAL PRIMARY KEY,
      shop_id INT NOT NULL DEFAULT 1 REFERENCES shop_settings(id) ON DELETE CASCADE,
      customer_id INT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
      channel TEXT NOT NULL CHECK (channel IN ('whatsapp', 'sms', 'copy', 'scheduled')),
      phone TEXT NOT NULL DEFAULT '',
      due_amount NUMERIC(12,2) NOT NULL DEFAULT 0,
      message TEXT NOT NULL,
      remind_from_date DATE,
      status TEXT NOT NULL DEFAULT 'sent' CHECK (status IN ('sent', 'scheduled')),
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

  // 2. Idempotent migration for pre-existing single-tenant DB tables on Neon
  await pool.query(`
    ALTER TABLE super_admins ADD COLUMN IF NOT EXISTS token_version INT NOT NULL DEFAULT 1;
    ALTER TABLE shop_settings ADD COLUMN IF NOT EXISTS plan_code TEXT NOT NULL DEFAULT 'free';
    ALTER TABLE shop_settings ADD COLUMN IF NOT EXISTS enforce_limit BOOLEAN NOT NULL DEFAULT TRUE;
    ALTER TABLE shop_settings ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'active';
    ALTER TABLE shop_settings ADD COLUMN IF NOT EXISTS billing_status TEXT NOT NULL DEFAULT 'free';
    ALTER TABLE shop_settings ADD COLUMN IF NOT EXISTS next_billing_date DATE;
    ALTER TABLE shop_settings ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
    ALTER TABLE shop_settings ADD COLUMN IF NOT EXISTS token_version INT NOT NULL DEFAULT 1;

    CREATE TABLE IF NOT EXISTS login_attempts (
      id SERIAL PRIMARY KEY,
      attempt_key TEXT NOT NULL,
      ip_address TEXT NOT NULL DEFAULT '',
      username TEXT NOT NULL DEFAULT '',
      success BOOLEAN NOT NULL DEFAULT FALSE,
      attempted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
    CREATE INDEX IF NOT EXISTS idx_login_attempts_key_time ON login_attempts(attempt_key, attempted_at DESC);

    CREATE TABLE IF NOT EXISTS audit_logs (
      id SERIAL PRIMARY KEY,
      actor_role TEXT NOT NULL,
      actor_name TEXT NOT NULL,
      shop_id INT REFERENCES shop_settings(id) ON DELETE SET NULL,
      action TEXT NOT NULL,
      detail TEXT NOT NULL DEFAULT '',
      ip_address TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    CREATE TABLE IF NOT EXISTS platform_settings (
      id INT PRIMARY KEY DEFAULT 1,
      bkash_number TEXT NOT NULL DEFAULT '01700-000000',
      bkash_type TEXT NOT NULL DEFAULT 'পার্সোনাল (Send Money)',
      nagad_number TEXT NOT NULL DEFAULT '01800-000000',
      nagad_type TEXT NOT NULL DEFAULT 'পার্সোনাল (Send Money)',
      rocket_number TEXT NOT NULL DEFAULT '',
      support_phone TEXT NOT NULL DEFAULT '01700-000000',
      payment_instruction TEXT NOT NULL DEFAULT 'বিকাশ বা নগদে নির্ধারিত মাসিক ফি পাঠিয়ে নিচে আপনার প্রেরক নম্বর ও ট্রানজেকশন আইডি (TrxID) জমা দিন। অ্যাডমিন যাচাই করে প্যাকেজ চালু করে দেবেন।',
      updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );

    INSERT INTO platform_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;
    ALTER TABLE platform_settings ADD COLUMN IF NOT EXISTS registration_fee NUMERIC(12,2) NOT NULL DEFAULT 100;

    CREATE TABLE IF NOT EXISTS shop_registrations (
      id SERIAL PRIMARY KEY,
      shop_name TEXT NOT NULL,
      owner_name TEXT NOT NULL,
      shop_phone TEXT NOT NULL,
      shop_address TEXT NOT NULL DEFAULT '',
      desired_username TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      reg_fee NUMERIC(12,2) NOT NULL DEFAULT 100,
      payment_method TEXT NOT NULL DEFAULT 'বিকাশ',
      sender_phone TEXT NOT NULL,
      trx_id TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
      admin_note TEXT NOT NULL DEFAULT '',
      created_shop_id INT REFERENCES shop_settings(id) ON DELETE SET NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      reviewed_at TIMESTAMPTZ
    );
    ALTER TABLE shop_registrations ADD COLUMN IF NOT EXISTS selected_plan_code TEXT NOT NULL DEFAULT 'free';
    ALTER TABLE shop_registrations ADD COLUMN IF NOT EXISTS plan_fee NUMERIC(12,2) NOT NULL DEFAULT 0;
    ALTER TABLE shop_registrations ADD COLUMN IF NOT EXISTS total_payable NUMERIC(12,2) NOT NULL DEFAULT 100;
    CREATE INDEX IF NOT EXISTS idx_shop_registrations_status ON shop_registrations(status, created_at DESC);

    CREATE TABLE IF NOT EXISTS payment_requests (
      id SERIAL PRIMARY KEY,
      shop_id INT NOT NULL REFERENCES shop_settings(id) ON DELETE CASCADE,
      plan_code TEXT NOT NULL,
      amount NUMERIC(12,2) NOT NULL,
      billing_month TEXT NOT NULL,
      method TEXT NOT NULL DEFAULT 'বিকাশ',
      sender_phone TEXT NOT NULL,
      trx_id TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
      admin_note TEXT NOT NULL DEFAULT '',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      reviewed_at TIMESTAMPTZ
    );
    CREATE INDEX IF NOT EXISTS idx_payment_requests_shop ON payment_requests(shop_id, created_at DESC);
  `);

  // Seed default Super Admin if none exists
  const saRes = await pool.query('SELECT COUNT(*)::int AS cnt FROM super_admins');
  if (saRes.rows[0].cnt === 0) {
    const saHash = await bcrypt.hash('super123', 10);
    await pool.query(
      `INSERT INTO super_admins (username, password_hash, full_name)
       VALUES ($1, $2, $3)`,
      ['superadmin', saHash, 'সুপার অ্যাডমিন']
    );
  }

  // Ensure default demo shop #1 exists before adding foreign keys on legacy DB
  let defaultShopId = 1;
  const settingsRes = await pool.query('SELECT id FROM shop_settings ORDER BY id ASC LIMIT 1');
  if (settingsRes.rows.length === 0) {
    const hash = await bcrypt.hash('admin123', 10);
    const ins = await pool.query(
      `INSERT INTO shop_settings (username, password_hash, owner_name, owner_role, shop_name, shop_phone, shop_address, plan_code, enforce_limit, status, billing_status)
       VALUES ($1,$2,$3,$4,$5,$6,$7,'free',TRUE,'active','free') RETURNING id`,
      ['admin', hash, 'রহিম উদ্দিন', 'মালিক', 'রহিম গ্রোসারি', '01711-223344', 'মিরপুর-১০, ঢাকা']
    );
    defaultShopId = ins.rows[0].id;
  } else {
    defaultShopId = settingsRes.rows[0].id;
  }

  // Add shop_id column to any legacy tables that were created before SaaS migration
  const tenantTables = [
    'products',
    'customers',
    'suppliers',
    'sales',
    'stock_movements',
    'customer_transactions',
    'supplier_transactions',
    'expenses',
    'due_reminders',
  ];
  for (const tbl of tenantTables) {
    await pool.query(
      `ALTER TABLE ${tbl} ADD COLUMN IF NOT EXISTS shop_id INT NOT NULL DEFAULT ${defaultShopId} REFERENCES shop_settings(id) ON DELETE CASCADE;`
    );
    await pool.query(`CREATE INDEX IF NOT EXISTS idx_${tbl}_shop_id ON ${tbl}(shop_id);`);
  }

  // Replace single-tenant UNIQUE(bill_no) on sales with multi-tenant UNIQUE(shop_id, bill_no)
  await pool.query(`
    ALTER TABLE sales DROP CONSTRAINT IF EXISTS sales_bill_no_key;
    CREATE UNIQUE INDEX IF NOT EXISTS idx_sales_shop_bill_no ON sales(shop_id, bill_no);
  `);

  // Seed initial realistic Bengali shop data for demo shop if it has zero products
  const prodRes = await pool.query(
    'SELECT COUNT(*)::int AS cnt FROM products WHERE shop_id = $1',
    [defaultShopId]
  );
  if (prodRes.rows[0].cnt === 0) {
    await seedDemoDataForShop(pool, defaultShopId);
  }
}

function daysAgo(n: number, hour = 11): Date {
  const d = new Date();
  d.setDate(d.getDate() - n);
  d.setHours(hour, 15, 0, 0);
  return d;
}

function dateOffsetISO(daysOffset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export async function seedDemoDataForShop(pool: Pool, shopId: number): Promise<void> {
  const productSeeds = [
    ['বাসমতি চাল', 'শস্য', 'কেজি', 118, 135, 42, 15],
    ['মিনিকেট চাল', 'শস্য', 'কেজি', 62, 70, 120, 30],
    ['সয়াবিন তেল', 'তেল', 'লিটার', 165, 178, 8, 10],
    ['মসুর ডাল', 'ডাল', 'কেজি', 110, 125, 26, 10],
    ['চিনি', 'মুদি', 'কেজি', 120, 130, 35, 15],
    ['আয়োডিনযুক্ত লবণ', 'মুদি', 'কেজি', 36, 42, 50, 12],
    ['ডিম', 'দুগ্ধজাত', 'ডজন', 130, 145, 6, 8],
    ['গুঁড়া দুধ', 'দুগ্ধজাত', 'কেজি', 640, 700, 12, 5],
    ['পেঁয়াজ', 'সবজি', 'কেজি', 50, 60, 70, 20],
    ['আলু', 'সবজি', 'কেজি', 28, 35, 90, 25],
    ['চা পাতা', 'মুদি', 'কেজি', 420, 470, 9, 5],
    ['কাপড় কাচার সাবান', 'গৃহস্থালি', 'পিস', 23, 28, 64, 15],
  ];

  const productIds: Record<string, { id: number; cost: number; sell: number; unit: string }> = {};
  for (const [name, cat, unit, cost, sell, stock, alert] of productSeeds) {
    const res = await pool.query(
      `INSERT INTO products (shop_id, name, category, unit, cost_price, sell_price, stock, alert_threshold)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id`,
      [shopId, name, cat, unit, cost, sell, stock, alert]
    );
    productIds[name as string] = {
      id: res.rows[0].id,
      cost: cost as number,
      sell: sell as number,
      unit: unit as string,
    };
  }

  const customerSeeds = [
    ['মিসেস আক্তার', '01712-345678', 'ব্লক-সি, মিরপুর-১০', 12400, dateOffsetISO(-14)],
    ['হাবিব চাচা', '01812-111222', 'রোড-৪, সেনপাড়া', 8200, dateOffsetISO(-12)],
    ['নাসিমা বেগম', '01912-909090', 'কাজীপাড়া, ঢাকা', 14600, dateOffsetISO(-14)],
    ['কামাল হোসেন', '01611-445566', 'শেওড়াপাড়া', 0, dateOffsetISO(5)],
  ];
  const customerIds: Record<string, number> = {};
  for (const [name, phone, address, opening, dueDate] of customerSeeds) {
    const res = await pool.query(
      `INSERT INTO customers (shop_id, name, phone, address, opening_balance, due_date)
       VALUES ($1,$2,$3,$4,$5,$6) RETURNING id`,
      [shopId, name, phone, address, opening, dueDate]
    );
    customerIds[name as string] = res.rows[0].id;
  }

  const supplierSeeds = [
    ['আনন্দ মাছ বাজার', 'তেল', '01521-974129', 'কারওয়ান বাজার', 0, null],
    ['করিম ট্রেডার্স', 'শস্য', '01710-100000', 'বাদামতলী, ঢাকা', 18400, dateOffsetISO(-5)],
    ['করিম ট্রেডার্স অ্যান্ড সন্স', 'দুগ্ধজাত', '01734-616283', 'মৌলভীবাজার', 3000, dateOffsetISO(-2)],
    ['করিম ট্রেডার্স এজেন্সি', 'পানীয়', '01746-424425', 'চকবাজার', 4300, dateOffsetISO(-9)],
    ['করিম ট্রেডার্স লিমিটেড', 'সবজি', '01722-808141', 'শ্যামবাজার', 1750, dateOffsetISO(-5)],
    ['কর্নার বেকারি সাপ্লাই', 'বেকারি', '01819-406106', 'মিরপুর-১', 21550, dateOffsetISO(-2)],
    ['যমুনা হোলসেল এজেন্সি', 'ডাল', '01755-332211', 'মৌলভীবাজার', 14650, dateOffsetISO(4)],
    ['বাংলা গ্রেইনস এজেন্সি', 'শস্য', '01843-922389', 'নারায়ণগঞ্জ', 9450, dateOffsetISO(10)],
  ];
  const supplierIds: Record<string, number> = {};
  for (const [name, cat, phone, addr, opening, dueDate] of supplierSeeds) {
    const res = await pool.query(
      `INSERT INTO suppliers (shop_id, name, category, phone, address, opening_balance, due_date)
       VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
      [shopId, name, cat, phone, addr, opening, dueDate]
    );
    supplierIds[name as string] = res.rows[0].id;
  }

  await pool.query(
    `INSERT INTO supplier_transactions (shop_id, supplier_id, type, amount, note, tx_date)
     VALUES ($1, $2, 'payment', 5500, 'আংশিক পরিশোধ (নগদ)', $3)`,
    [shopId, supplierIds['কর্নার বেকারি সাপ্লাই'], daysAgo(6)]
  );

  type SaleSeed = {
    billNo: number;
    daysBack: number;
    hour: number;
    type: 'cash' | 'due';
    customer?: string;
    items: [string, number][];
  };

  const saleSeeds: SaleSeed[] = [
    { billNo: 435, daysBack: 6, hour: 10, type: 'cash', items: [['বাসমতি চাল', 6], ['সয়াবিন তেল', 5], ['মসুর ডাল', 4]] },
    { billNo: 436, daysBack: 5, hour: 12, type: 'cash', items: [['মিনিকেট চাল', 25], ['চিনি', 6], ['গুঁড়া দুধ', 2], ['পেঁয়াজ', 5]] },
    { billNo: 437, daysBack: 4, hour: 15, type: 'cash', items: [['সয়াবিন তেল', 6], ['চা পাতা', 2], ['ডিম', 4]] },
    { billNo: 438, daysBack: 3, hour: 11, type: 'due', customer: 'নাসিমা বেগম', items: [['চা পাতা', 2], ['মিনিকেট চাল', 1], ['সয়াবিন তেল', 4]] },
    { billNo: 439, daysBack: 2, hour: 16, type: 'due', customer: 'নাসিমা বেগম', items: [['সয়াবিন তেল', 3], ['মসুর ডাল', 3]] },
    { billNo: 440, daysBack: 1, hour: 10, type: 'cash', items: [['গুঁড়া দুধ', 2], ['আলু', 3], ['বাসমতি চাল', 10], ['সয়াবিন তেল', 6]] },
    { billNo: 441, daysBack: 1, hour: 14, type: 'due', customer: 'নাসিমা বেগম', items: [['মসুর ডাল', 3], ['আলু', 2]] },
    { billNo: 442, daysBack: 0, hour: 9, type: 'cash', items: [['সয়াবিন তেল', 4], ['কাপড় কাচার সাবান', 1]] },
    { billNo: 443, daysBack: 0, hour: 10, type: 'cash', items: [['মসুর ডাল', 3], ['পেঁয়াজ', 2], ['মিনিকেট চাল', 2]] },
    { billNo: 444, daysBack: 0, hour: 11, type: 'cash', items: [['চা পাতা', 1], ['আয়োডিনযুক্ত লবণ', 2]] },
    { billNo: 445, daysBack: 0, hour: 12, type: 'due', customer: 'হাবিব চাচা', items: [['আলু', 1], ['গুঁড়া দুধ', 1]] },
    { billNo: 446, daysBack: 0, hour: 13, type: 'cash', items: [['মসুর ডাল', 4], ['চিনি', 1], ['গুঁড়া দুধ', 1], ['সয়াবিন তেল', 4]] },
  ];

  for (const s of saleSeeds) {
    let subtotal = 0;
    let totalCost = 0;
    const lineItems = s.items.map(([pName, qty]) => {
      const p = productIds[pName];
      const lineTotal = p.sell * qty;
      const lineCost = p.cost * qty;
      subtotal += lineTotal;
      totalCost += lineCost;
      return { p, pName, qty, lineTotal };
    });
    const profit = subtotal - totalCost;
    const custId = s.customer ? customerIds[s.customer] : null;
    const dueDate = s.type === 'due' ? dateOffsetISO(5) : null;

    const saleRes = await pool.query(
      `INSERT INTO sales (shop_id, bill_no, payment_type, customer_id, due_date, subtotal, total_cost, profit, paid_amount, due_amount, sale_date)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING id`,
      [
        shopId,
        s.billNo,
        s.type,
        custId,
        dueDate,
        subtotal,
        totalCost,
        profit,
        s.type === 'cash' ? subtotal : 0,
        s.type === 'due' ? subtotal : 0,
        daysAgo(s.daysBack, s.hour),
      ]
    );
    const saleId = saleRes.rows[0].id;
    for (const item of lineItems) {
      await pool.query(
        `INSERT INTO sale_items (sale_id, product_id, product_name, unit, qty, cost_price, sell_price, line_total)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [saleId, item.p.id, item.pName, item.p.unit, item.qty, item.p.cost, item.p.sell, item.lineTotal]
      );
    }
  }

  const expenseSeeds: ['shop' | 'personal', string, number, string, number][] = [
    ['shop', 'বিদ্যুৎ বিল', 2400, 'ফ্রিজ ও লাইট', 0],
    ['personal', 'পরিবার', 3500, 'সপ্তাহের বাজার', 2],
    ['shop', 'কর্মচারীর বেতন', 6000, 'সহকারী ছেলে', 4],
    ['shop', 'পরিবহন', 900, 'পাইকারি বাজার থেকে ভ্যান ভাড়া', 6],
    ['shop', 'দোকান ভাড়া', 15000, 'মাসিক ভাড়া', 9],
    ['personal', 'চিকিৎসা', 1800, 'ডাক্তার দেখানো', 12],
  ];

  for (const [scope, cat, amount, note, dBack] of expenseSeeds) {
    await pool.query(
      `INSERT INTO expenses (shop_id, scope, category, amount, note, expense_date)
       VALUES ($1,$2,$3,$4,$5,$6)`,
      [shopId, scope, cat, amount, note, daysAgo(dBack, 14)]
    );
  }
}
