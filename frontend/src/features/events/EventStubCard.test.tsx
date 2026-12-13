import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { EventStubCard } from './EventStubCard';
import type { EventCategory, UpcomingEvent } from './types';

const rockNight: UpcomingEvent = {
  id: 'event-1',
  code: 'ROCK-2026',
  name: 'Rock Night',
  venue: 'Arena One',
  category: 'concert',
  startsAt: new Date(2027, 2, 14, 19, 30).toISOString(),
  price: 1499,
  seatsAvailable: 42,
};

function categoryChipFor(label: string): HTMLElement | null {
  return screen.getByText(label).closest('[data-testid="category-chip"]');
}

describe('EventStubCard', () => {
  it('shows the category, name, venue, date and time, code, price and seats left', () => {
    render(<EventStubCard event={rockNight} onBook={vi.fn()} />);
    const card = within(screen.getByRole('article'));

    expect(card.getByRole('heading', { level: 2, name: 'Rock Night' })).toBeInTheDocument();
    expect(card.getByText('Arena One')).toBeInTheDocument();
    expect(card.getByText('Sun, 14 Mar 2027 · 19:30')).toBeInTheDocument();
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
    render(<EventStubCard event={{ ...rockNight, category }} onBook={vi.fn()} />);

    expect(categoryChipFor(label)?.querySelector(`svg.${iconClass}`)).toBeInTheDocument();
  });

  it("shows a 'Sold out' badge with an icon instead of seats left when no seats remain", () => {
    render(<EventStubCard event={{ ...rockNight, seatsAvailable: 0 }} onBook={vi.fn()} />);

    const badgeIcon = document.querySelector('svg.lucide-ban[aria-hidden="true"]');
    expect(badgeIcon?.parentElement).toHaveTextContent('Sold out');
    expect(screen.queryByText(/seats left/i)).not.toBeInTheDocument();
  });

  it('lets the user pick a ticket count between 1 and the seats left and shows the live total', async () => {
    const user = userEvent.setup();
    render(<EventStubCard event={{ ...rockNight, seatsAvailable: 3 }} onBook={vi.fn()} />);
    const card = within(screen.getByRole('article'));
    expect(card.getByRole('button', { name: 'Decrease tickets' })).toBeDisabled();
    expect(card.getByText('Total: ₹1,499.00')).toBeInTheDocument();

    await user.click(card.getByRole('button', { name: 'Increase tickets' }));
    await user.click(card.getByRole('button', { name: 'Increase tickets' }));

    expect(card.getByLabelText('Tickets')).toHaveValue('3');
    expect(card.getByText('Total: ₹4,497.00')).toBeInTheDocument();
    expect(card.getByRole('button', { name: 'Increase tickets' })).toBeDisabled();
    expect(card.getByRole('button', { name: 'Book' })).toBeEnabled();
  });

  it("shows a disabled 'Sold out' button when no seats remain and a disabled 'Event started' button once the event has started", () => {
    const { rerender } = render(<EventStubCard event={{ ...rockNight, seatsAvailable: 0 }} onBook={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Sold out' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Book' })).not.toBeInTheDocument();

    rerender(<EventStubCard event={{ ...rockNight, startsAt: new Date(Date.now() - 60_000).toISOString() }} onBook={vi.fn()} />);

    expect(screen.getByRole('button', { name: 'Event started' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Book' })).not.toBeInTheDocument();
  });
});
