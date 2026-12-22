import type { PlanCode } from './plans';

export interface ShopProfile {
  id: number;
  shopId: number;
  username: string;
  ownerName: string;
  ownerRole: string;
  shopName: string;
  shopPhone: string;
  shopAddress: string;
  avatarUrl: string;
  planCode: PlanCode;
  enforceLimit: boolean;
  status: 'active' | 'suspended';
  billingStatus: 'free' | 'paid' | 'due';
  nextBillingDate: string | null;
  customerCount: number;
  effectiveMonthlyFee: number;
  effectivePlanCode: PlanCode;
  effectivePlanName: string;
  maxCustomers: number | null;
  isImpersonating?: boolean;
}

export interface SuperAdminProfile {
  id: number;
  username: string;
  fullName: string;
}

export interface Product {
  id: number;
  name: string;
  category: string;
  unit: string;
  costPrice: number;
  sellPrice: number;
  stock: number;
  alertThreshold: number;
  createdAt: string;
}

export interface SaleItem {
  id: number;
  saleId: number;
  productId: number | null;
  productName: string;
  unit: string;
  qty: number;
  costPrice: number;
  sellPrice: number;
  lineTotal: number;
}

export interface Sale {
  id: number;
  billNo: number;
  paymentType: 'cash' | 'due';
  customerId: number | null;
  customerName: string | null;
  customerPhone: string | null;
  dueDate: string | null;
  subtotal: number;
  totalCost: number;
  profit: number;
  paidAmount: number;
  dueAmount: number;
  note: string;
  saleDate: string;
  items: SaleItem[];
}

export interface CustomerTransaction {
  id: number;
  customerId: number;
  type: 'manual_due' | 'payment';
  amount: number;
  dueDate: string | null;
  note: string;
  txDate: string;
}

export interface DueReminder {
  id: number;
  customerId: number;
  customerName?: string;
  channel: 'whatsapp' | 'sms' | 'copy' | 'scheduled';
  phone: string;
  dueAmount: number;
  message: string;
  remindFromDate: string | null;
  status: 'sent' | 'scheduled';
  createdAt: string;
}

export interface Customer {
  id: number;
  name: string;
  phone: string;
  address: string;
  openingBalance: number;
  dueDate: string | null;
  currentDue: number;
  lastPaymentAmount: number | null;
  lastPaymentDate: string | null;
  lastReminderAt: string | null;
  lastReminderChannel: string | null;
  createdAt: string;
}

export interface SupplierTransaction {
  id: number;
  supplierId: number;
  type: 'purchase' | 'payment';
  amount: number;
  dueDate: string | null;
  note: string;
  txDate: string;
}

export interface Supplier {
  id: number;
  name: string;
  category: string;
  phone: string;
  address: string;
  openingBalance: number;
  dueDate: string | null;
  currentBalance: number;
  lastPaymentAmount: number | null;
  lastPaymentDate: string | null;
  createdAt: string;
}

export interface Expense {
  id: number;
  scope: 'shop' | 'personal';
  category: string;
  amount: number;
  note: string;
  expenseDate: string;
}

export interface SubscriptionPayment {
  id: number;
  shopId: number;
  shopName?: string;
  ownerName?: string;
  planCode: PlanCode;
  amount: number;
  billingMonth: string;
  method: string;
  note: string;
  paidAt: string;
}

export interface PlatformPaymentSettings {
  bkashNumber: string;
  bkashType: string;
  nagadNumber: string;
  nagadType: string;
  rocketNumber: string;
  supportPhone: string;
  paymentInstruction: string;
  registrationFee: number;
}

export interface ShopRegistration {
  id: number;
  shopName: string;
  ownerName: string;
  shopPhone: string;
  shopAddress: string;
  desiredUsername: string;
  selectedPlanCode: PlanCode;
  regFee: number;
  planFee: number;
  totalPayable: number;
  paymentMethod: string;
  senderPhone: string;
  trxId: string;
  note: string;
  status: 'pending' | 'approved' | 'rejected';
  adminNote: string;
  createdShopId: number | null;
  createdAt: string;
  reviewedAt: string | null;
}

export interface PaymentRequest {
  id: number;
  shopId: number;
  shopName?: string;
  ownerName?: string;
  planCode: PlanCode;
  amount: number;
  billingMonth: string;
  method: string;
  senderPhone: string;
  trxId: string;
  note: string;
  status: 'pending' | 'approved' | 'rejected';
  adminNote: string;
  createdAt: string;
  reviewedAt: string | null;
}

export interface AuditLogEntry {
  id: number;
  actorRole: string;
  actorName: string;
  shopId: number | null;
  action: string;
  detail: string;
  ipAddress: string;
  createdAt: string;
}

export interface BootstrapData {
  profile: ShopProfile;
  products: Product[];
  sales: Sale[];
  customers: Customer[];
  customerTransactions: CustomerTransaction[];
  suppliers: Supplier[];
  supplierTransactions: SupplierTransaction[];
  expenses: Expense[];
  dueReminders: DueReminder[];
  subscriptionPayments: SubscriptionPayment[];
  platformSettings: PlatformPaymentSettings;
  paymentRequests: PaymentRequest[];
}

export interface AdminShopSummary {
  id: number;
  username: string;
  shopName: string;
  ownerName: string;
  shopPhone: string;
  shopAddress: string;
  planCode: PlanCode;
  effectivePlanCode: PlanCode;
  effectivePlanName: string;
  monthlyFee: number;
  maxCustomers: number | null;
  enforceLimit: boolean;
  status: 'active' | 'suspended';
  billingStatus: 'free' | 'paid' | 'due';
  nextBillingDate: string | null;
  customerCount: number;
  productCount: number;
  salesCount: number;
  totalSalesAmount: number;
  lastPaidAt: string | null;
  createdAt: string;
}

export interface AdminOverviewData {
  admin: SuperAdminProfile;
  shops: AdminShopSummary[];
  payments: SubscriptionPayment[];
  platformSettings: PlatformPaymentSettings;
  paymentRequests: PaymentRequest[];
  shopRegistrations: ShopRegistration[];
  auditLogs: AuditLogEntry[];
  stats: {
    totalShops: number;
    activeShops: number;
    suspendedShops: number;
    totalCustomers: number;
    estimatedMrr: number;
    collectedThisMonth: number;
    dueShopsCount: number;
    pendingRequestsCount: number;
    pendingRegistrationsCount: number;
  };
}
