import { describe, expect, it } from 'vitest';
import { formatPrice } from './format';

describe('formatPrice', () => {
  it('shows rupees with the ₹ sign and two decimals', () => {
    expect(formatPrice(1499.5)).toBe('₹1,499.50');
  });

  it('groups digits the Indian way and keeps two decimals for whole rupees', () => {
    expect(formatPrice(150000)).toBe('₹1,50,000.00');
  });
});
