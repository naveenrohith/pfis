/** Formatting helpers shared across views. */

export function formatCurrency(value: number | null | undefined, currency = 'INR'): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    maximumFractionDigits: 0,
  }).format(value ?? 0);
}

export function formatChartCurrency(value: unknown, currency = 'INR'): string {
  const candidate = Array.isArray(value) ? value[0] : value;
  const numeric = typeof candidate === 'number' ? candidate : Number(candidate);
  return formatCurrency(Number.isFinite(numeric) ? numeric : 0, currency);
}

export function formatChartAxisCurrency(value: unknown, currency = 'INR'): string {
  const candidate = Array.isArray(value) ? value[0] : value;
  const numeric = typeof candidate === 'number' ? candidate : Number(candidate);
  if (!Number.isFinite(numeric)) return '';
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency,
    notation: 'compact',
    maximumFractionDigits: 1,
  }).format(numeric);
}

export function formatChartDate(value: unknown): string {
  if (typeof value !== 'string' || !value.trim()) return '';
  const date = new Date(`${value.slice(0, 10)}T12:00:00`);
  if (!Number.isFinite(date.getTime())) return value;
  return new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short' }).format(date);
}

export function formatCompact(value: number | null | undefined): string {
  const n = value ?? 0;
  if (Math.abs(n) >= 10_000_000) return `${(n / 10_000_000).toFixed(1)}Cr`;
  if (Math.abs(n) >= 100_000) return `${(n / 100_000).toFixed(1)}L`;
  if (Math.abs(n) >= 1_000) return `${(n / 1_000).toFixed(1)}k`;
  return String(Math.round(n));
}

export function formatSignedAmount(
  amount: number,
  type: string,
  currency = 'INR',
): { text: string; tone: 'positive' | 'negative' | 'neutral' } {
  const isCredit = type === 'credit' || type === 'refund';
  const sign = isCredit ? '+' : '-';
  return {
    text: `${sign}${formatCurrency(Math.abs(amount), currency)}`,
    tone: isCredit ? 'positive' : 'negative',
  };
}

export function initials(value: string): string {
  const parts = value.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

const DATE_FORMATTER = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

export function monthLabel(month: number, year: number): string {
  return `${MONTH_NAMES[month - 1]} ${year}`;
}

export function parseDateValue(value: string): Date {
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [y, m, d] = value.split('-').map(Number);
    return new Date(y, m - 1, d);
  }
  return new Date(value);
}

export function relativeDateGroup(value: string): 'Today' | 'Yesterday' | 'This week' | 'Earlier' {
  const date = parseDateValue(value);
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffDays = Math.floor((startOfToday.getTime() - date.getTime()) / 86_400_000);
  if (diffDays <= 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return 'This week';
  return 'Earlier';
}

export function formatCountdown(expiresAt: number | null): string | null {
  if (!expiresAt) return null;
  const ms = expiresAt - Date.now();
  if (ms <= 0) return 'expired';
  const minutes = Math.floor(ms / 60_000);
  if (minutes >= 60) return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
  if (minutes >= 1) return `${minutes}m`;
  return `${Math.floor(ms / 1000)}s`;
}

export function formatTime(value?: string): string {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDate(value?: string | null): string {
  if (!value) return '—';
  const date = parseDateValue(value);
  if (Number.isNaN(date.getTime())) return value;
  return DATE_FORMATTER.format(date);
}

export function dateInputValueInTimezone(timezone: string, instant = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(instant);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}

export function calendarDayDifference(later: string, earlier: string): number {
  const [laterYear, laterMonth, laterDay] = later.split('-').map(Number);
  const [earlierYear, earlierMonth, earlierDay] = earlier.split('-').map(Number);
  return Math.floor(
    (Date.UTC(laterYear, laterMonth - 1, laterDay) -
      Date.UTC(earlierYear, earlierMonth - 1, earlierDay)) /
      86_400_000,
  );
}

const HORIZON_LOW_POINT_REASON_COPY: Record<string, string> = {
  cash_plan_primary_account_required:
    'Choose a primary bank account in Plan › Safe to spend to project a lowest balance.',
  forecast_path_unavailable: 'The balance forecast does not have a dated path yet.',
  forecast_low_data: 'PFIS needs more dated activity before naming a lowest point.',
};

const MACHINE_REASON_CODE = /^[a-z0-9]+(?:_[a-z0-9]+)*$/;

/** Maps Financial Horizon low-point reason codes to user-facing copy; never shows raw codes. */
export function formatHorizonLowPointReason(
  reason: string | null | undefined,
  fallback = 'PFIS needs more balance-forecast evidence before naming a lowest point.',
): string {
  if (!reason) return fallback;
  if (HORIZON_LOW_POINT_REASON_COPY[reason]) return HORIZON_LOW_POINT_REASON_COPY[reason];
  return MACHINE_REASON_CODE.test(reason) ? fallback : reason;
}

const HORIZON_STATUS_LABELS: Record<string, string> = {
  healthy: 'Clear',
  attention: 'Attention',
  deficit: 'Deficit',
  low_data: 'Evidence needed',
  stale: 'Stale evidence',
};

/** User-facing label for a Financial Horizon status. */
export function formatHorizonStatus(status: string): string {
  return HORIZON_STATUS_LABELS[status] ?? humanizeCode(status);
}

/** Turns a machine code such as `gmail_sync` into readable words ("gmail sync"). */
export function humanizeCode(code: string): string {
  return code.replace(/[_-]+/g, ' ');
}

const PAYMENT_METHOD_LABELS: Record<string, string> = {
  upi: 'UPI',
  credit_card: 'Credit card',
  debit_card: 'Debit card',
  net_banking: 'Net banking',
  netbanking: 'Net banking',
  neft: 'NEFT',
  imps: 'IMPS',
  rtgs: 'RTGS',
  atm: 'ATM',
  emi: 'EMI',
  cash: 'Cash',
  wallet: 'Wallet',
  bank_transfer: 'Bank transfer',
  transfer: 'Transfer',
};

/** User-facing label for a payment method code such as `credit_card` or `upi`. */
export function formatPaymentMethod(method: string | null | undefined): string {
  if (!method) return '—';
  const key = method.toLowerCase();
  if (PAYMENT_METHOD_LABELS[key]) return PAYMENT_METHOD_LABELS[key];
  const words = humanizeCode(key);
  return words.charAt(0).toUpperCase() + words.slice(1);
}
