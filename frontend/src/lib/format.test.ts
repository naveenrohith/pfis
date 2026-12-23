import { describe, expect, it } from 'vitest';
import {
  calendarDayDifference,
  dateInputValueInTimezone,
  formatChartAxisCurrency,
  formatChartCurrency,
  formatChartDate,
  formatCurrency,
  formatDate,
  formatCompact,
  formatHorizonLowPointReason,
  formatPaymentMethod,
  formatSignedAmount,
  initials,
  relativeDateGroup,
} from '@/lib/format';

describe('format helpers', () => {
  it('labels payment methods with acronyms and sentence case', () => {
    expect(formatPaymentMethod('upi')).toBe('UPI');
    expect(formatPaymentMethod('credit_card')).toBe('Credit card');
    expect(formatPaymentMethod('standing_instruction')).toBe('Standing instruction');
    expect(formatPaymentMethod(null)).toBe('—');
  });

  it('formats currency without fraction digits', () => {
    expect(formatCurrency(1234, 'INR')).toContain('1,234');
  });

  it('compacts large numbers', () => {
    expect(formatCompact(1500)).toBe('1.5k');
    expect(formatCompact(250000)).toBe('2.5L');
  });

  it('formats chart values without trusting third-party payload types', () => {
    expect(formatChartCurrency(1234, 'INR')).toContain('1,234');
    expect(formatChartCurrency('1234', 'INR')).toContain('1,234');
    expect(formatChartCurrency(undefined, 'INR')).toContain('0');
  });

  it('keeps chart axes explicit about currency and concise about dates', () => {
    expect(formatChartAxisCurrency(43_362, 'INR')).toContain('₹');
    expect(formatChartAxisCurrency('not-a-number', 'INR')).toBe('');
    const chartDate = formatChartDate('2026-08-11');
    const sampleDate = new Date('2026-08-11T12:00:00');
    expect(chartDate).toContain(
      new Intl.DateTimeFormat(undefined, { month: 'short' }).format(sampleDate),
    );
    expect(chartDate).toContain(new Intl.NumberFormat().format(11));
    expect(chartDate).not.toContain('2026');
    expect(formatChartDate('not-a-date')).toBe('not-a-date');
  });

  it('signs amounts by type', () => {
    expect(formatSignedAmount(100, 'debit').tone).toBe('negative');
    expect(formatSignedAmount(100, 'credit').tone).toBe('positive');
    expect(formatSignedAmount(100, 'refund').text.startsWith('+')).toBe(true);
  });

  it('derives initials', () => {
    expect(initials('Naveen Rohith')).toBe('NR');
    expect(initials('demo@pfis.app')).toBe('DE');
  });

  it('groups a far-past date as Earlier', () => {
    expect(relativeDateGroup('2000-01-01')).toBe('Earlier');
  });

  it('formats calendar dates consistently across runtime locales', () => {
    expect(formatDate('2026-08-11')).toBe('11 Aug 2026');
  });

  it('groups today', () => {
    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
      now.getDate(),
    ).padStart(2, '0')}`;
    expect(relativeDateGroup(today)).toBe('Today');
  });

  it('derives date input values from the financial timezone', () => {
    const instant = new Date('2026-07-30T20:00:00Z');
    expect(dateInputValueInTimezone('Asia/Kolkata', instant)).toBe('2026-07-31');
    expect(dateInputValueInTimezone('America/Los_Angeles', instant)).toBe('2026-07-30');
  });

  it('compares calendar dates without daylight-saving drift', () => {
    expect(calendarDayDifference('2026-03-10', '2026-03-01')).toBe(9);
  });
});

describe('formatHorizonLowPointReason', () => {
  it('never renders raw machine reason codes', () => {
    expect(formatHorizonLowPointReason('cash_plan_primary_account_required')).toBe(
      'Choose a primary bank account in Plan › Safe to spend to project a lowest balance.',
    );
    expect(formatHorizonLowPointReason('forecast_insufficient_data')).toBe(
      'PFIS needs more balance-forecast evidence before naming a lowest point.',
    );
    expect(formatHorizonLowPointReason(null, 'Fallback copy.')).toBe('Fallback copy.');
    expect(formatHorizonLowPointReason('Balance forecast needs a fresh anchor.')).toBe(
      'Balance forecast needs a fresh anchor.',
    );
  });
});
