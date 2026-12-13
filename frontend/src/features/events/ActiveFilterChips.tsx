import { X } from 'lucide-react';
import { CATEGORY_LABELS } from './category-labels';
import { formatPrice } from '../../ui/format';
import type { EventFilters } from './filters';

type Chip = { label: string; remove: (filters: EventFilters) => EventFilters };

export function ActiveFilterChips({ filters, onChange }: { filters: EventFilters; onChange: (filters: EventFilters) => void }) {
  const chips = chipsFor(filters);
  if (chips.length === 0) return null;
  return (
    <ul aria-label="Active filters" className="flex flex-wrap gap-2">
      {chips.map((chip) => (
        <li key={chip.label}>
          <button
            type="button"
            aria-label={`Remove filter: ${chip.label}`}
            onClick={() => onChange(chip.remove(filters))}
            className="inline-flex min-h-11 items-center gap-2 rounded-full bg-primary/12 px-4 text-sm font-medium text-primary"
          >
            {chip.label}
            <X aria-hidden="true" size={16} />
          </button>
        </li>
      ))}
    </ul>
  );
}

function chipsFor(filters: EventFilters): Chip[] {
  const chips: Chip[] = [];
  if (filters.q.trim()) chips.push({ label: `Search: ${filters.q.trim()}`, remove: (f) => ({ ...f, q: '' }) });
  filters.categories.forEach((category) =>
    chips.push({
      label: CATEGORY_LABELS[category],
      remove: (f) => ({ ...f, categories: f.categories.filter((selected) => selected !== category) }),
    }),
  );
  if (filters.from) chips.push({ label: `From ${filters.from}`, remove: (f) => ({ ...f, from: '' }) });
  if (filters.to) chips.push({ label: `To ${filters.to}`, remove: (f) => ({ ...f, to: '' }) });
  if (filters.minPrice) chips.push({ label: `Min ${formatPrice(Number(filters.minPrice))}`, remove: (f) => ({ ...f, minPrice: '' }) });
  if (filters.maxPrice) chips.push({ label: `Max ${formatPrice(Number(filters.maxPrice))}`, remove: (f) => ({ ...f, maxPrice: '' }) });
  return chips;
}
