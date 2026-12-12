const PRICE_LOCALE = 'en-IN';
const CURRENCY = 'INR';

const priceFormatter = new Intl.NumberFormat(PRICE_LOCALE, {
  style: 'currency',
  currency: CURRENCY,
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatPrice(rupees: number): string {
  return priceFormatter.format(rupees);
}
