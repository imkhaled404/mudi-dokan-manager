export type PlanCode = 'free' | 'starter' | 'standard' | 'pro' | 'unlimited';

export interface PackagePlan {
  code: PlanCode;
  nameBn: string;
  rangeLabelBn: string;
  minCustomers: number;
  maxCustomers: number | null; // null = unlimited (500+)
  monthlyFee: number;
}

export const SAAS_PLANS: PackagePlan[] = [
  {
    code: 'free',
    nameBn: 'ফ্রি',
    rangeLabelBn: '০ – ২০ জন ক্রেতা',
    minCustomers: 0,
    maxCustomers: 20,
    monthlyFee: 0,
  },
  {
    code: 'starter',
    nameBn: 'স্টার্টার',
    rangeLabelBn: '২১ – ৫০ জন ক্রেতা',
    minCustomers: 21,
    maxCustomers: 50,
    monthlyFee: 20,
  },
  {
    code: 'standard',
    nameBn: 'স্ট্যান্ডার্ড',
    rangeLabelBn: '৫১ – ২০০ জন ক্রেতা',
    minCustomers: 51,
    maxCustomers: 200,
    monthlyFee: 50,
  },
  {
    code: 'pro',
    nameBn: 'প্রো',
    rangeLabelBn: '২০১ – ৪৯৯ জন ক্রেতা',
    minCustomers: 201,
    maxCustomers: 499,
    monthlyFee: 100,
  },
  {
    code: 'unlimited',
    nameBn: 'আনলিমিটেড',
    rangeLabelBn: '৫০০+ জন ক্রেতা',
    minCustomers: 500,
    maxCustomers: null,
    monthlyFee: 200,
  },
];

export function getPlanByCode(code: string | null | undefined): PackagePlan {
  return SAAS_PLANS.find((p) => p.code === code) || SAAS_PLANS[0];
}

/**
 * Computes the billing package automatically from customer count:
 *  0..20   -> Free (৳0/mo)
 *  21..50  -> Starter (৳20/mo)
 *  51..200 -> Standard (৳50/mo)
 *  201..499 -> Pro (৳100/mo)
 *  500+    -> Unlimited (৳200/mo)
 */
export function getPlanForCustomerCount(count: number): PackagePlan {
  const n = Math.max(0, Math.floor(count));
  if (n <= 20) return SAAS_PLANS[0];
  if (n <= 50) return SAAS_PLANS[1];
  if (n <= 200) return SAAS_PLANS[2];
  if (n < 500) return SAAS_PLANS[3];
  return SAAS_PLANS[4];
}

export function getEffectivePlan(params: {
  planCode: PlanCode;
  enforceLimit: boolean;
  customerCount: number;
}): PackagePlan {
  const assigned = getPlanByCode(params.planCode);
  if (params.enforceLimit) {
    return assigned;
  }
  const usagePlan = getPlanForCustomerCount(params.customerCount);
  // In auto-tier mode, use the higher of assigned or actual usage tier
  return usagePlan.monthlyFee >= assigned.monthlyFee ? usagePlan : assigned;
}

export function getNextUpgradePlan(currentCode: PlanCode): PackagePlan | null {
  const idx = SAAS_PLANS.findIndex((p) => p.code === currentCode);
  if (idx < 0 || idx >= SAAS_PLANS.length - 1) return null;
  return SAAS_PLANS[idx + 1];
}
