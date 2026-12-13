import { useEffect, useId, useState } from 'react';
import { Calendar, MapPin } from 'lucide-react';
import { Alert } from '../../ui/Alert';
import { CategoryChip } from '../../ui/CategoryChip';
import { BookingStatusBadge } from '../../ui/StatusBadge';
import { TicketStub } from '../../ui/TicketStub';
import { formatEventDate, formatPrice } from '../../ui/format';
import { useSession } from '../auth/SessionProvider';
import { fetchMyBookings, type MyBooking } from './bookings-api';

type BookingsState = { status: 'loading' } | { status: 'loaded'; bookings: MyBooking[] } | { status: 'error' };

export function MyBookingsPage() {
  const { apiClient } = useSession();
  const [state, setState] = useState<BookingsState>({ status: 'loading' });

  useEffect(() => {
    let isCurrent = true;
    fetchMyBookings(apiClient).then(
      (bookings) => isCurrent && setState({ status: 'loaded', bookings }),
      () => isCurrent && setState({ status: 'error' }),
    );
    return () => {
      isCurrent = false;
    };
  }, [apiClient]);

  return (
    <>
      <h1 className="font-display text-3xl font-bold text-text">My Bookings</h1>
      <BookingsContent state={state} />
    </>
  );
}

function BookingsContent({ state }: { state: BookingsState }) {
  switch (state.status) {
    case 'loading':
      return (
        <p role="status" className="sr-only">
          Loading bookings…
        </p>
      );
    case 'error':
      return <Alert>Could not load your bookings.</Alert>;
    case 'loaded':
      return (
        <div className="mt-6 flex flex-col gap-4">
          {state.bookings.map((booking) => (
            <BookingStub key={booking.id} booking={booking} />
          ))}
        </div>
      );
  }
}

function BookingStub({ booking }: { booking: MyBooking }) {
  const nameId = useId();
  const { event } = booking;
  return (
    <TicketStub
      labelledBy={nameId}
      main={
        <>
          <CategoryChip category={event.category} />
          <h2 id={nameId} className="font-display text-xl font-semibold text-text">
            {event.name}
          </h2>
          <p className="flex items-center gap-2 text-sm text-text">
            <MapPin size={16} aria-hidden="true" />
            <span>{event.venue}</span>
          </p>
          <p className="flex items-center gap-2 text-sm text-text">
            <Calendar size={16} aria-hidden="true" />
            <span>{formatEventDate(event.startsAt)}</span>
          </p>
        </>
      }
      stub={
        <>
          <p className="text-sm text-text-muted tabular-nums">
            {booking.tickets} {booking.tickets === 1 ? 'ticket' : 'tickets'}
          </p>
          <p className="font-display text-2xl font-semibold text-text tabular-nums">
            {formatPrice(booking.totalPrice)}
          </p>
          <BookingStatusBadge status={booking.status} cancelReason={booking.cancelReason} />
        </>
      }
    />
  );
}
