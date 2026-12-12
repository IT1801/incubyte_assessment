import { Drama, Music, Presentation, Trophy, type LucideIcon } from 'lucide-react';

export type Category = 'concert' | 'conference' | 'sports' | 'theatre';

type CategoryStyle = { label: string; Icon: LucideIcon; className: string };

const CATEGORY_STYLES: Record<Category, CategoryStyle> = {
  concert: { label: 'Concert', Icon: Music, className: 'bg-cat-concert/12 text-cat-concert' },
  conference: {
    label: 'Conference',
    Icon: Presentation,
    className: 'bg-cat-conference/12 text-cat-conference',
  },
  sports: { label: 'Sports', Icon: Trophy, className: 'bg-cat-sports/12 text-cat-sports' },
  theatre: { label: 'Theatre', Icon: Drama, className: 'bg-cat-theatre/12 text-cat-theatre' },
};

export function CategoryChip({ category }: { category: Category }) {
  const { label, Icon, className } = CATEGORY_STYLES[category];
  return (
    <span
      data-testid="category-chip"
      className={`inline-flex w-fit items-center gap-1.5 rounded-full px-3 py-1 text-sm font-medium ${className}`}
    >
      <Icon size={16} aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}
