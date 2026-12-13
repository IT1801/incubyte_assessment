import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { delay, http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { server } from '../../test/msw-server';
import { renderSignedIn } from '../../test/render-signed-in';
import { EventsPage } from './EventsPage';
import type { UpcomingEvent } from './types';

const zetaFest: UpcomingEvent = {
  id: 'event-1',
  code: 'ZF-001',
  name: 'Zeta Fest',
  venue: 'Harbour Arena',
  category: 'concert',
  startsAt: '2027-01-10T19:00:00.000Z',
  price: 45,
  seatsAvailable: 120,
};

const upcomingEventsSoonestFirst: UpcomingEvent[] = [
  zetaFest,
  {
    id: 'event-2',
    code: 'AE-002',
    name: 'Alpha Expo',
    venue: 'City Convention Centre',
    category: 'conference',
    startsAt: '2027-02-05T09:00:00.000Z',
    price: 80,
    seatsAvailable: 300,
  },
  {
    id: 'event-3',
    code: 'ML-003',
    name: 'Mango Live',
    venue: 'Riverside Theatre',
    category: 'theatre',
    startsAt: '2027-03-20T20:00:00.000Z',
    price: 30,
    seatsAvailable: 60,
  },
];

describe('EventsPage', () => {
  it('shows skeleton stubs while the events are loading', async () => {
    server.use(http.get('/api/events', () => new Promise<never>(() => {})));

    renderSignedIn(<EventsPage />);

    expect((await screen.findAllByTestId('ticket-stub-skeleton')).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole('status')).toHaveTextContent('Loading events…');
  });

  it("shows a ticket icon and 'No upcoming events yet' when there are no upcoming events", async () => {
    server.use(http.get('/api/events', () => HttpResponse.json([])));

    renderSignedIn(<EventsPage />);

    const message = await screen.findByText('No upcoming events yet');
    expect(message.parentElement?.querySelector('svg.lucide-ticket[aria-hidden="true"]')).toBeInTheDocument();
    expect(screen.queryAllByTestId('ticket-stub-skeleton')).toHaveLength(0);
    expect(screen.queryByText('Loading events…')).not.toBeInTheDocument();
  });

  it('lists upcoming events as ticket-stub cards in the order received, requesting them with the access token', async () => {
    let authorizationHeader: string | null = null;
    server.use(
      http.get('/api/events', ({ request }) => {
        authorizationHeader = request.headers.get('Authorization');
        return HttpResponse.json(upcomingEventsSoonestFirst);
      }),
    );

    renderSignedIn(<EventsPage />);

    const cards = await screen.findAllByRole('article');
    expect(cards).toHaveLength(3);
    upcomingEventsSoonestFirst.forEach((event, index) => expect(cards[index]).toHaveAccessibleName(event.name));
    expect(authorizationHeader).toBe('Bearer access-token');
    expect(screen.queryAllByTestId('ticket-stub-skeleton')).toHaveLength(0);
  });

  it('shows an alert with a Try again button when loading fails, and Try again reloads the list', async () => {
    let requestCount = 0;
    server.use(
      http.get('/api/events', async () => {
        requestCount += 1;
        if (requestCount === 1) {
          return HttpResponse.json(
            { error: { code: 'INTERNAL_ERROR', message: 'Something went wrong. Please try again.' } },
            { status: 500 },
          );
        }
        await delay(50);
        return HttpResponse.json([zetaFest]);
      }),
    );
    const user = userEvent.setup();

    renderSignedIn(<EventsPage />);

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Could not load events.');
    expect(alert.querySelector('svg[aria-hidden="true"]')).toBeInTheDocument();
    const tryAgain = screen.getByRole('button', { name: 'Try again' });
    expect(screen.queryAllByTestId('ticket-stub-skeleton')).toHaveLength(0);
    expect(screen.queryByText('No upcoming events yet')).not.toBeInTheDocument();

    await user.click(tryAgain);

    expect(screen.getByRole('status')).toHaveTextContent('Loading events…');
    expect(screen.getAllByTestId('ticket-stub-skeleton').length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(await screen.findByRole('article', { name: zetaFest.name })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    expect(requestCount).toBe(2);
  });

  it('books the chosen tickets, showing Booking… while waiting, then a toast and fewer seats left', async () => {
    let bookedBody: unknown = null;
    server.use(
      http.get('/api/events', () => HttpResponse.json([{ ...zetaFest, seatsAvailable: 5 }])),
      http.post('/api/events/event-1/book', async ({ request }) => {
        bookedBody = await request.json();
        await delay(50);
        return HttpResponse.json(
          { id: 'booking-1', eventId: 'event-1', tickets: 2, totalPrice: 90, bookedAt: '2026-12-13T10:00:00.000Z', status: 'confirmed' },
          { status: 201 },
        );
      }),
    );
    const user = userEvent.setup();
    renderSignedIn(<EventsPage />);
    await user.click(await screen.findByRole('button', { name: 'Increase tickets' }));

    await user.click(screen.getByRole('button', { name: 'Book' }));

    expect(screen.getByRole('button', { name: 'Booking…' })).toBeDisabled();
    expect(await screen.findByRole('status')).toHaveTextContent('Booked 2 tickets');
    expect(bookedBody).toEqual({ tickets: 2 });
    expect(screen.getByText('3 seats left')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Book' })).toBeEnabled();
  });

  it('shows the API error inline on the card and leaves the seats unchanged when booking fails', async () => {
    server.use(
      http.get('/api/events', () => HttpResponse.json([{ ...zetaFest, seatsAvailable: 5 }])),
      http.post('/api/events/event-1/book', () =>
        HttpResponse.json(
          { error: { code: 'NOT_ENOUGH_SEATS', message: 'Only 1 seat is left for this event.' } },
          { status: 409 },
        ),
      ),
    );
    const user = userEvent.setup();
    renderSignedIn(<EventsPage />);

    await user.click(await screen.findByRole('button', { name: 'Book' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Only 1 seat is left for this event.');
    expect(screen.getByRole('button', { name: 'Book' })).toBeEnabled();
    expect(screen.getByText('5 seats left')).toBeInTheDocument();
  });
});
