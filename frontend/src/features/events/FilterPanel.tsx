import { EVENT_CATEGORIES, type EventFilters } from './filters';
import { CATEGORY_LABELS } from './category-labels';
import type { EventCategory } from './types';

type FilterPanelProps = {
  filters: EventFilters;
  onChange: (filters: EventFilters) => void;
};

const INPUT_CLASSES =
  'h-11 w-full rounded-lg border border-border-strong bg-surface px-3 text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus';

export function FilterPanel({ filters, onChange }: FilterPanelProps) {
  const setField = (name: keyof Omit<EventFilters, 'categories'>) => (value: string) =>
    onChange({ ...filters, [name]: value });

  function toggleCategory(category: EventCategory) {
    const categories = filters.categories.includes(category)
      ? filters.categories.filter((selected) => selected !== category)
      : [...filters.categories, category];
    onChange({ ...filters, categories });
  }

  return (
    <div className="flex flex-col gap-5">
      <LabelledInput label="Search events" type="search" value={filters.q} onChange={setField('q')} />
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-2 text-sm font-medium text-text">Category</legend>
        <div className="flex flex-wrap gap-2">
          {EVENT_CATEGORIES.map((category) => (
            <button
              key={category}
              type="button"
              aria-pressed={filters.categories.includes(category)}
              onClick={() => toggleCategory(category)}
              className="min-h-11 rounded-full border border-border-strong px-4 text-sm font-medium aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-on-primary"
            >
              {CATEGORY_LABELS[category]}
            </button>
          ))}
        </div>
      </fieldset>
      <fieldset className="grid grid-cols-2 gap-3">
        <legend className="mb-2 text-sm font-medium text-text">Date range</legend>
        <LabelledInput label="From date" type="date" value={filters.from} onChange={setField('from')} />
        <LabelledInput label="To date" type="date" value={filters.to} onChange={setField('to')} />
      </fieldset>
      <fieldset className="grid grid-cols-2 gap-3">
        <legend className="mb-2 text-sm font-medium text-text">Price range (₹)</legend>
        <LabelledInput
          label="Min price"
          type="number"
          min="0"
          step="0.01"
          value={filters.minPrice}
          onChange={setField('minPrice')}
        />
        <LabelledInput
          label="Max price"
          type="number"
          min="0"
          step="0.01"
          value={filters.maxPrice}
          onChange={setField('maxPrice')}
        />
      </fieldset>
    </div>
  );
}

type LabelledInputProps = {
  label: string;
  type: string;
  value: string;
  onChange: (value: string) => void;
  min?: string;
  step?: string;
};

function LabelledInput({ label, onChange, ...inputProps }: LabelledInputProps) {
  return (
    <label className="flex flex-col gap-1 text-sm font-medium text-text">
      {label}
      <input className={INPUT_CLASSES} onChange={(event) => onChange(event.target.value)} {...inputProps} />
    </label>
  );
}
