import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { server } from '../../test/msw-server';
import { renderSignedIn } from '../../test/render-signed-in';
import { formatEventDate, formatPrice } from '../../ui/format';
import { MyBookingsPage } from './MyBookingsPage';
import type { MyBooking } from './bookings-api';

const startsAt = '2099-01-10T19:00:00.000Z';

const confirmedBooking: MyBooking = {
  id: 'booking-1',
  tickets: 2,
  totalPrice: 90,
  bookedAt: '2026-12-01T10:00:00.000Z',
  status: 'confirmed',
  cancelReason: null,
  event: {
    id: 'event-1',
    code: 'ZF-001',
    name: 'Zeta Fest',
    venue: 'Harbour Arena',
    category: 'concert',
    startsAt,
  },
};

const cancelledBooking: MyBooking = {
  ...confirmedBooking,
  id: 'booking-2',
  status: 'cancelled',
  event: { ...confirmedBooking.event, id: 'event-2', name: 'Alpha Expo', venue: 'City Convention Centre' },
};

const eventCancelledBooking: MyBooking = {
  ...cancelledBooking,
  id: 'booking-3',
  cancelReason: 'Event cancelled',
  event: { ...confirmedBooking.event, id: 'event-3', name: 'Mango Live', venue: 'Riverside Theatre' },
};

describe('MyBookingsPage', () => {
  it('lists each booking with its event, date, venue, tickets, total and a status badge', async () => {
    server.use(
      http.get('/api/bookings/me', () =>
        HttpResponse.json([confirmedBooking, cancelledBooking, eventCancelledBooking]),
      ),
    );

    renderSignedIn(<MyBookingsPage />);

    const zetaFest = await screen.findByRole('article', { name: 'Zeta Fest' });
    expect(within(zetaFest).getByText('Harbour Arena')).toBeInTheDocument();
    expect(within(zetaFest).getByText(formatEventDate(startsAt))).toBeInTheDocument();
    expect(within(zetaFest).getByText(/2 tickets/)).toBeInTheDocument();
    expect(within(zetaFest).getByText(formatPrice(90))).toBeInTheDocument();
    expect(within(zetaFest).getByText('Confirmed')).toBeInTheDocument();
    expect(within(screen.getByRole('article', { name: 'Alpha Expo' })).getByText('Cancelled')).toBeInTheDocument();
    expect(
      within(screen.getByRole('article', { name: 'Mango Live' })).getByText('Event cancelled'),
    ).toBeInTheDocument();
  });

  it('cancels a confirmed booking for an upcoming event after confirming in a dialog', async () => {
    let cancelledPath = '';
    server.use(
      http.get('/api/bookings/me', () => HttpResponse.json([confirmedBooking])),
      http.post('/api/bookings/:id/cancel', ({ request }) => {
        cancelledPath = new URL(request.url).pathname;
        return HttpResponse.json({ ...confirmedBooking, status: 'cancelled' });
      }),
    );
    const user = userEvent.setup();
    renderSignedIn(<MyBookingsPage />);

    const booking = await screen.findByRole('article', { name: 'Zeta Fest' });
    await user.click(within(booking).getByRole('button', { name: 'Cancel' }));

    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveTextContent('Zeta Fest');
    expect(dialog).toHaveTextContent('2 tickets');
    expect(within(dialog).getByRole('button', { name: 'Keep booking' })).toHaveFocus();
    await user.click(within(dialog).getByRole('button', { name: 'Cancel booking' }));

    expect(await within(booking).findByText('Cancelled')).toBeInTheDocument();
    expect(cancelledPath).toBe('/api/bookings/booking-1/cancel');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(within(booking).queryByRole('button', { name: 'Cancel' })).not.toBeInTheDocument();
  });

  it('shows the reason instead of a Cancel button for bookings that cannot be cancelled', async () => {
    const startedBooking: MyBooking = {
      ...confirmedBooking,
      id: 'booking-4',
      event: { ...confirmedBooking.event, id: 'event-4', name: 'Past Gig', startsAt: '2020-01-10T19:00:00.000Z' },
    };
    server.use(
      http.get('/api/bookings/me', () =>
        HttpResponse.json([startedBooking, cancelledBooking, eventCancelledBooking]),
      ),
    );

    renderSignedIn(<MyBookingsPage />);

    await screen.findByRole('article', { name: 'Past Gig' });
    expect(screen.queryByRole('button', { name: 'Cancel' })).not.toBeInTheDocument();
    expect(within(screen.getByRole('article', { name: 'Past Gig' })).getByText('Event has started')).toBeInTheDocument();
    expect(within(screen.getByRole('article', { name: 'Alpha Expo' })).getByText('Booking cancelled')).toBeInTheDocument();
    expect(within(screen.getByRole('article', { name: 'Mango Live' })).getByText('Event was cancelled')).toBeInTheDocument();
  });

  it('keeps the dialog open and shows the API error when cancelling fails', async () => {
    server.use(
      http.get('/api/bookings/me', () => HttpResponse.json([confirmedBooking])),
      http.post('/api/bookings/:id/cancel', () =>
        HttpResponse.json(
          { error: { code: 'EVENT_STARTED', message: 'This event has already started.' } },
          { status: 409 },
        ),
      ),
    );
    const user = userEvent.setup();
    renderSignedIn(<MyBookingsPage />);

    await user.click(await screen.findByRole('button', { name: 'Cancel' }));
    const dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Cancel booking' }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent('This event has already started.');
  });

  it("shows 'No bookings yet' with a link to Events when there are no bookings", async () => {
    server.use(http.get('/api/bookings/me', () => HttpResponse.json([])));

    renderSignedIn(<MyBookingsPage />);

    expect(await screen.findByText('No bookings yet')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Events' })).toHaveAttribute('href', '/events');
  });
});
