const BN_DIGITS = ['০', '১', '২', '৩', '৪', '৫', '৬', '৭', '৮', '৯'];

export const BN_MONTHS = [
  'জানুয়ারি',
  'ফেব্রুয়ারি',
  'মার্চ',
  'এপ্রিল',
  'মে',
  'জুন',
  'জুলাই',
  'আগস্ট',
  'সেপ্টেম্বর',
  'অক্টোবর',
  'নভেম্বর',
  'ডিসেম্বর',
];

export const BN_MONTHS_SHORT = [
  'জানু',
  'ফেব্রু',
  'মার্চ',
  'এপ্রি',
  'মে',
  'জুন',
  'জুলাই',
  'আগ',
  'সেপ্টে',
  'অক্টো',
  'নভে',
  'ডিসে',
];

export const BN_WEEKDAYS = [
  'রবিবার',
  'সোমবার',
  'মঙ্গলবার',
  'বুধবার',
  'বৃহস্পতিবার',
  'শুক্রবার',
  'শনিবার',
];

export const BN_WEEKDAYS_SHORT = [
  'রবি',
  'সোম',
  'মঙ্গল',
  'বুধ',
  'বৃহস্পতি',
  'শুক্র',
  'শনি',
];

export function toBnDigits(input: string | number): string {
  return String(input).replace(/\d/g, (d) => BN_DIGITS[Number(d)]);
}

/**
 * Formats a number using South Asian (lakh/crore) grouping with Bengali digits.
 * Example: 186900 -> "১,৮৬,৯০০"
 */
export function formatBnNumber(value: number, decimals = 0): string {
  const num = Number.isFinite(value) ? value : 0;
  const neg = num < 0;
  const abs = Math.abs(num);
  const fixed = decimals > 0 ? abs.toFixed(decimals) : String(Math.round(abs));
  const [intPart, decPart] = fixed.split('.');

  let formattedInt = intPart;
  if (intPart.length > 3) {
    const last3 = intPart.slice(-3);
    const rest = intPart.slice(0, -3);
    const groupedRest = rest.replace(/\B(?=(\d{2})+(?!\d))/g, ',');
    formattedInt = `${groupedRest},${last3}`;
  }

  const combined = decPart ? `${formattedInt}.${decPart}` : formattedInt;
  return `${neg ? '-' : ''}${toBnDigits(combined)}`;
}

export function formatTaka(value: number, showSign = false): string {
  const num = Number.isFinite(value) ? value : 0;
  if (num < 0) {
    return `-৳${formatBnNumber(Math.abs(num))}`;
  }
  return `${showSign && num > 0 ? '+' : ''}৳${formatBnNumber(num)}`;
}

export function formatBnDateFull(dateInput: Date | string): string {
  const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (Number.isNaN(d.getTime())) return '—';
  return `${BN_WEEKDAYS[d.getDay()]}, ${toBnDigits(d.getDate())} ${BN_MONTHS[d.getMonth()]}, ${toBnDigits(d.getFullYear())}`;
}

export function formatBnDateShort(dateInput: Date | string | null | undefined): string {
  if (!dateInput) return '—';
  const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (Number.isNaN(d.getTime())) return '—';
  return `${toBnDigits(d.getDate())} ${BN_MONTHS_SHORT[d.getMonth()]}`;
}

export function formatBnDateMedium(dateInput: Date | string | null | undefined): string {
  if (!dateInput) return '—';
  const d = typeof dateInput === 'string' ? new Date(dateInput) : dateInput;
  if (Number.isNaN(d.getTime())) return '—';
  return `${toBnDigits(d.getDate())} ${BN_MONTHS_SHORT[d.getMonth()]}, ${toBnDigits(d.getFullYear())}`;
}

export function formatBnHeaderDate(dateInput: Date = new Date()): string {
  return `${BN_WEEKDAYS[dateInput.getDay()]} ${toBnDigits(dateInput.getDate())} ${BN_MONTHS[dateInput.getMonth()]}`;
}

export function formatBnMonthYear(year: number, monthIndex: number): string {
  return `${BN_MONTHS[monthIndex]} ${toBnDigits(year)}`;
}

export function toISODateLocal(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getNextMonday(from: Date = new Date()): Date {
  const d = new Date(from.getFullYear(), from.getMonth(), from.getDate());
  const day = d.getDay(); // 0=Sun, 1=Mon, ...
  const diff = day === 1 ? 7 : (8 - day) % 7 || 7;
  d.setDate(d.getDate() + diff);
  return d;
}

export function daysOverdue(dueDate: string | Date | null | undefined): number {
  if (!dueDate) return 0;
  const due = typeof dueDate === 'string' ? new Date(dueDate) : dueDate;
  if (Number.isNaN(due.getTime())) return 0;
  const today = new Date();
  const startToday = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const startDue = new Date(due.getFullYear(), due.getMonth(), due.getDate());
  const diffMs = startToday.getTime() - startDue.getTime();
  return Math.floor(diffMs / (1000 * 60 * 60 * 24));
}

export function getGreetingBn(date: Date = new Date()): string {
  const h = date.getHours();
  if (h >= 5 && h < 12) return 'শুভ সকাল';
  if (h >= 12 && h < 16) return 'শুভ দুপুর';
  if (h >= 16 && h < 19) return 'শুভ বিকেল';
  return 'শুভ সন্ধ্যা';
}

export function getInitialsBn(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'মু';
  if (parts.length === 1) return Array.from(parts[0]).slice(0, 2).join('');
  return `${Array.from(parts[0])[0] ?? ''}${Array.from(parts[1])[0] ?? ''}`;
}

/**
 * Normalizes Bangladeshi mobile numbers for WhatsApp / SMS links.
 * Examples:
 *  "01712-345678" -> "8801712345678"
 *  "+8801712345678" -> "8801712345678"
 */
export function normalizeBdPhone(phone: string): string {
  const digits = phone.replace(/[^\d]/g, '');
  if (!digits) return '';
  if (digits.startsWith('880')) return digits;
  if (digits.startsWith('01') && digits.length === 11) return `88${digits}`;
  if (digits.startsWith('1') && digits.length === 10) return `880${digits}`;
  return digits;
}

export function buildDueReminderMessage(params: {
  customerName: string;
  shopName: string;
  dueAmount: number;
  targetDate: string;
  template: 'polite' | 'monday' | 'urgent';
  shopPhone?: string;
}): string {
  const { customerName, shopName, dueAmount, targetDate, template, shopPhone } = params;
  const amountText = formatTaka(dueAmount);
  const dateText = targetDate ? formatBnDateFull(targetDate) : formatBnDateFull(getNextMonday());
  const contactLine = shopPhone ? `\nযোগাযোগ: ${shopPhone}` : '';

  if (template === 'monday') {
    return `আসসালামু আলাইকুম ${customerName},\n${shopName}-এ আপনার বর্তমান বকেয়া ${amountText}। আগামী ${dateText} থেকে বকেয়া পরিশোধের জন্য বিনীত অনুরোধ করা হলো।\nধন্যবাদ — ${shopName}${contactLine}`;
  }
  if (template === 'urgent') {
    return `আসসালামু আলাইকুম ${customerName},\n${shopName}-এ আপনার বকেয়া ${amountText} পরিশোধের তারিখ ইতোমধ্যে পেরিয়ে গেছে। অনুগ্রহ করে ${dateText}-এর মধ্যে বকেয়া টাকা পরিশোধ করুন।\nধন্যবাদ — ${shopName}${contactLine}`;
  }
  return `আসসালামু আলাইকুম ${customerName},\nআশা করি ভালো আছেন। ${shopName}-এ আপনার মোট বকেয়া ${amountText}। সুবিধামতো ${dateText}-এর মধ্যে পরিশোধ করলে উপকৃত হব।\nধন্যবাদ — ${shopName}${contactLine}`;
}

export function downloadCsv(filename: string, headers: string[], rows: (string | number)[][]): void {
  const escapeCell = (val: string | number) => {
    let s = String(val ?? '');
    if (/^[=+\-@\t\r]/.test(s)) {
      s = `'${s}`;
    }
    if (s.includes(',') || s.includes('"') || s.includes('\n')) {
      return `"${s.replace(/"/g, '""')}"`;
    }
    return s;
  };
  const csvBody = [
    headers.map(escapeCell).join(','),
    ...rows.map((r) => r.map(escapeCell).join(',')),
  ].join('\n');

  const blob = new Blob(['\uFEFF' + csvBody], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
