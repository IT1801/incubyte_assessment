import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { EventStubCard } from './EventStubCard';
import type { EventCategory, UpcomingEvent } from './types';

const rockNight: UpcomingEvent = {
  id: 'event-1',
  code: 'ROCK-2026',
  name: 'Rock Night',
  venue: 'Arena One',
  category: 'concert',
  startsAt: new Date(2026, 2, 14, 19, 30).toISOString(),
  price: 1499,
  seatsAvailable: 42,
};

function categoryChipFor(label: string): HTMLElement | null {
  return screen.getByText(label).closest('[data-testid="category-chip"]');
}

describe('EventStubCard', () => {
  it('shows the category, name, venue, date and time, code, price and seats left', () => {
    render(<EventStubCard event={rockNight} />);
    const card = within(screen.getByRole('article'));

    expect(card.getByRole('heading', { level: 2, name: 'Rock Night' })).toBeInTheDocument();
    expect(card.getByText('Arena One')).toBeInTheDocument();
    expect(card.getByText('Sat, 14 Mar 2026 · 19:30')).toBeInTheDocument();
    expect(card.getByText('ROCK-2026')).toBeInTheDocument();
    expect(card.getByText('₹1,499.00')).toBeInTheDocument();
    expect(
      card.getByText('42 seats left').querySelector('svg[aria-hidden="true"]'),
    ).toBeInTheDocument();
    expect(categoryChipFor('Concert')?.querySelector('svg.lucide-music')).toBeInTheDocument();
  });

  it.each<[EventCategory, string, string]>([
    ['concert', 'Concert', 'lucide-music'],
    ['conference', 'Conference', 'lucide-presentation'],
    ['sports', 'Sports', 'lucide-trophy'],
    ['theatre', 'Theatre', 'lucide-drama'],
  ])('shows a %s chip labelled %s with the %s icon', (category, label, iconClass) => {
    render(<EventStubCard event={{ ...rockNight, category }} />);

    expect(categoryChipFor(label)?.querySelector(`svg.${iconClass}`)).toBeInTheDocument();
  });

  it.each<[string, number]>([
    ['an available', 42],
    ['a sold-out', 0],
  ])('shows no ticket stepper and no Book button for %s event', (_label, seatsAvailable) => {
    render(<EventStubCard event={{ ...rockNight, seatsAvailable }} />);

    expect(screen.queryAllByRole('button')).toHaveLength(0);
    expect(screen.queryByRole('spinbutton')).not.toBeInTheDocument();
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument();
    expect(screen.queryByText(/book/i)).not.toBeInTheDocument();
  });

  it("shows a 'Sold out' badge with an icon instead of seats left when no seats remain", () => {
    render(<EventStubCard event={{ ...rockNight, seatsAvailable: 0 }} />);

    expect(
      screen.getByText('Sold out').querySelector('svg.lucide-ban[aria-hidden="true"]'),
    ).toBeInTheDocument();
    expect(screen.queryByText(/seats left/i)).not.toBeInTheDocument();
  });
});
