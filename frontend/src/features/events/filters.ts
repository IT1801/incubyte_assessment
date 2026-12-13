import type { EventCategory } from './types';

export type EventFilters = {
  q: string;
  categories: EventCategory[];
  from: string;
  to: string;
  minPrice: string;
  maxPrice: string;
};

export const EVENT_CATEGORIES: EventCategory[] = ['concert', 'conference', 'sports', 'theatre'];

export const NO_FILTERS: EventFilters = { q: '', categories: [], from: '', to: '', minPrice: '', maxPrice: '' };

export function toSearchParams(filters: EventFilters): URLSearchParams {
  const params = new URLSearchParams();
  const q = filters.q.trim();
  if (q) params.set('q', q);
  filters.categories.forEach((category) => params.append('category', category));
  (['from', 'to', 'minPrice', 'maxPrice'] as const).forEach((name) => {
    if (filters[name]) params.set(name, filters[name]);
  });
  return params;
}

// Each non-empty text, date or price field counts as one; each selected category counts as one.
export function countActiveFilters(filters: EventFilters): number {
  return Array.from(toSearchParams(filters)).length;
}

export function filtersFromSearchParams(params: URLSearchParams): EventFilters {
  const categories = params
    .getAll('category')
    .filter((value): value is EventCategory => (EVENT_CATEGORIES as string[]).includes(value));
  return {
    q: params.get('q') ?? '',
    categories,
    from: params.get('from') ?? '',
    to: params.get('to') ?? '',
    minPrice: params.get('minPrice') ?? '',
    maxPrice: params.get('maxPrice') ?? '',
  };
}
