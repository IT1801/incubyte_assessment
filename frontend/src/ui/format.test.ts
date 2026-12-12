import { describe, expect, it } from 'vitest';
import { formatEventDate, formatPrice } from './format';

describe('formatPrice', () => {
  it('shows rupees with the ₹ sign and two decimals', () => {
    expect(formatPrice(1499.5)).toBe('₹1,499.50');
  });

  it('groups digits the Indian way and keeps two decimals for whole rupees', () => {
    expect(formatPrice(150000)).toBe('₹1,50,000.00');
  });
});

describe('formatEventDate', () => {
  it('shows weekday, day, month, year and 24-hour time separated by a middle dot', () => {
    const startsAt = new Date(2026, 2, 14, 19, 30).toISOString();

    expect(formatEventDate(startsAt)).toBe('Sat, 14 Mar 2026 · 19:30');
  });

  it('shows a time just after midnight as 00:05 and a single-digit day without padding', () => {
    const startsAt = new Date(2026, 3, 5, 0, 5).toISOString();

    expect(formatEventDate(startsAt)).toBe('Sun, 5 Apr 2026 · 00:05');
  });
});
