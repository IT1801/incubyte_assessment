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

const DATE_LOCALE = 'en-GB';

const dateFormatter = new Intl.DateTimeFormat(DATE_LOCALE, {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

const timeFormatter = new Intl.DateTimeFormat(DATE_LOCALE, {
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

function partsOf(
  formatter: Intl.DateTimeFormat,
  date: Date,
): Record<string, string> {
  return Object.fromEntries(
    formatter.formatToParts(date).map(({ type, value }) => [type, value]),
  );
}

export function formatEventDate(isoDateTime: string): string {
  const date = new Date(isoDateTime);
  const { weekday, day, month, year } = partsOf(dateFormatter, date);
  const { hour, minute } = partsOf(timeFormatter, date);
  return `${weekday}, ${day} ${month} ${year} · ${hour}:${minute}`;
}
