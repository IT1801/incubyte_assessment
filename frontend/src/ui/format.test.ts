import { describe, expect, it } from 'vitest';
import { formatPrice } from './format';

describe('formatPrice', () => {
  it('shows rupees with the ₹ sign and two decimals', () => {
    expect(formatPrice(1499.5)).toBe('₹1,499.50');
  });
});
