import { NextResponse } from 'next/server';
import { getSuperAdminSession, hashPassword } from '@/lib/auth';
import { ensureInitialized, getPool, query, seedDemoDataForShop } from '@/lib/db';
import { getPlanByCode, type PlanCode } from '@/lib/plans';

export async function POST(req: Request) {
  const adminSession = await getSuperAdminSession();
  if (!adminSession) {
    return NextResponse.json({ error: 'সুপার অ্যাডমিন অনুমতি প্রয়োজন।' }, { status: 403 });
  }

  try {
    const body = await req.json();
    const shopName = String(body.shopName || '').trim();
    const ownerName = String(body.ownerName || '').trim();
    const shopPhone = String(body.shopPhone || '').trim();
    const shopAddress = String(body.shopAddress || '').trim();
    const username = String(body.username || '').trim().toLowerCase();
    const password = String(body.password || '');
    const planCode = getPlanByCode(body.planCode).code as PlanCode;
    const enforceLimit = body.enforceLimit !== undefined ? Boolean(body.enforceLimit) : true;
    const seedDemo = Boolean(body.seedDemo);

    if (!shopName || !ownerName || !username || password.length < 4) {
      return NextResponse.json(
        { error: 'দোকানের নাম, মালিকের নাম, ইউজারনেম এবং কমপক্ষে ৪ অক্ষরের পাসওয়ার্ড দিন।' },
        { status: 400 }
      );
    }

    if (!/^[a-z0-9._-]+$/.test(username)) {
      return NextResponse.json(
        { error: 'ইউজারনেমে শুধু ইংরেজি অক্ষর, সংখ্যা, ডট, ড্যাশ বা আন্ডারস্কোর ব্যবহার করুন।' },
        { status: 400 }
      );
    }

    const [dupShop, dupAdmin] = await Promise.all([
      query('SELECT id FROM shop_settings WHERE LOWER(username) = LOWER($1) LIMIT 1', [username]),
      query('SELECT id FROM super_admins WHERE LOWER(username) = LOWER($1) LIMIT 1', [username]),
    ]);
    if (dupShop.rows.length > 0 || dupAdmin.rows.length > 0) {
      return NextResponse.json(
        { error: `"${username}" ইউজারনেমটি ইতিমধ্যেই ব্যবহৃত হয়েছে। অন্য ইউজারনেম দিন।` },
        { status: 409 }
      );
    }

    const plan = getPlanByCode(planCode);
    const billingStatus = plan.monthlyFee === 0 ? 'free' : 'due';
    const nextBillingDate =
      plan.monthlyFee === 0
        ? null
        : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

    const passwordHash = await hashPassword(password);
    const ins = await query(
      `INSERT INTO shop_settings
        (username, password_hash, owner_name, owner_role, shop_name, shop_phone, shop_address, plan_code, enforce_limit, status, billing_status, next_billing_date)
       VALUES ($1,$2,$3,'মালিক',$4,$5,$6,$7,$8,'active',$9,$10)
       RETURNING id`,
      [
        username,
        passwordHash,
        ownerName,
        shopName,
        shopPhone,
        shopAddress,
        planCode,
        enforceLimit,
        billingStatus,
        nextBillingDate,
      ]
    );

    const shopId = ins.rows[0].id;
    if (seedDemo) {
      await ensureInitialized();
      await seedDemoDataForShop(getPool(), shopId);
    }

    return NextResponse.json({ id: shopId, username }, { status: 201 });
  } catch (err) {
    console.error('Create shop error:', err);
    return NextResponse.json({ error: 'নতুন দোকান তৈরি করা যায়নি।' }, { status: 500 });
  }
}
