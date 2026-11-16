import { describe, it, expect } from 'vitest';
import {
  formatCurrency,
  formatDate,
  formatDateTime,
  truncate,
  pluralize,
  initials,
  paymentLabel,
} from './format';

describe('formatCurrency', () => {
  it('formats whole numbers without decimals in en-IN style', () => {
    expect(formatCurrency(999)).toBe('₹999');
    expect(formatCurrency(128999)).toBe('₹1,28,999');
  });

  it('formats decimal numbers with 2 decimal places', () => {
    expect(formatCurrency(1299.5)).toBe('₹1,299.50');
    expect(formatCurrency(12.34)).toBe('₹12.34');
  });

  it('formats zero as ₹0', () => {
    expect(formatCurrency(0)).toBe('₹0');
  });

  it('handles null, undefined and invalid values gracefully', () => {
    expect(formatCurrency(null)).toBe('₹0');
    expect(formatCurrency(undefined)).toBe('₹0');
    expect(formatCurrency('invalid')).toBe('₹0');
  });
});

describe('formatDate', () => {
  it('formats valid ISO date strings to "12 Nov 2026" style', () => {
    const formatted = formatDate('2026-11-12T10:00:00Z');
    expect(formatted).toMatch(/12\s+Nov\s+2026/);
  });

  it('returns empty string for null, undefined or invalid dates', () => {
    expect(formatDate(null)).toBe('');
    expect(formatDate(undefined)).toBe('');
    expect(formatDate('invalid-date')).toBe('');
  });
});

describe('formatDateTime', () => {
  it('formats valid ISO date strings to date and time', () => {
    const formatted = formatDateTime('2026-11-12T15:45:00');
    expect(formatted).toMatch(/12\s+Nov\s+2026/);
    expect(formatted).toMatch(/(am|pm)/i);
  });

  it('returns empty string for null, undefined or invalid dates', () => {
    expect(formatDateTime(null)).toBe('');
    expect(formatDateTime(undefined)).toBe('');
    expect(formatDateTime('invalid-date')).toBe('');
  });
});

describe('truncate', () => {
  it('does not truncate if string length is <= n', () => {
    expect(truncate('hello', 10)).toBe('hello');
    expect(truncate('hello', 5)).toBe('hello');
  });

  it('truncates and appends ellipsis if string length > n', () => {
    expect(truncate('hello world', 5)).toBe('hello...');
  });

  it('returns empty string for null or undefined', () => {
    expect(truncate(null, 5)).toBe('');
    expect(truncate(undefined, 5)).toBe('');
  });
});

describe('pluralize', () => {
  it('formats singular when count is 1', () => {
    expect(pluralize(1, 'item')).toBe('1 item');
  });

  it('formats plural when count is greater than 1', () => {
    expect(pluralize(3, 'item')).toBe('3 items');
  });

  it('formats plural when count is 0', () => {
    expect(pluralize(0, 'item')).toBe('0 items');
  });

  it('supports custom plural suffix/word', () => {
    expect(pluralize(2, 'category', 'categories')).toBe('2 categories');
    expect(pluralize(1, 'category', 'categories')).toBe('1 category');
  });
});

describe('initials', () => {
  it('extracts initials for two words', () => {
    expect(initials('Demo User')).toBe('DU');
  });

  it('extracts initial for single word', () => {
    expect(initials('Madonna')).toBe('M');
  });

  it('extracts first and last initials for multiple words', () => {
    expect(initials('John Fitzgerald Kennedy')).toBe('JK');
  });

  it('returns ? for null, empty or whitespace-only names', () => {
    expect(initials(null)).toBe('?');
    expect(initials(undefined)).toBe('?');
    expect(initials('')).toBe('?');
    expect(initials('   ')).toBe('?');
  });
});

describe('paymentLabel', () => {
  it('returns "Cash on Delivery" for COD', () => {
    expect(paymentLabel('COD')).toBe('Cash on Delivery');
  });

  it('returns "Card (demo)" for DUMMY_CARD', () => {
    expect(paymentLabel('DUMMY_CARD')).toBe('Card (demo)');
  });

  it('returns unknown values unchanged', () => {
    expect(paymentLabel('UPI')).toBe('UPI');
    expect(paymentLabel('NET_BANKING')).toBe('NET_BANKING');
    expect(paymentLabel(null)).toBe(null);
    expect(paymentLabel(undefined)).toBe(undefined);
  });
});

