export interface ShopProfile {
  id: number;
  username: string;
  ownerName: string;
  ownerRole: string;
  shopName: string;
  shopPhone: string;
  shopAddress: string;
  avatarUrl: string;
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
}
