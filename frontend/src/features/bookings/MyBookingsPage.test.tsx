import { screen, within } from '@testing-library/react';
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
});
