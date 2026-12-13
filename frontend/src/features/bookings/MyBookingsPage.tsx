import { useEffect, useId, useState } from 'react';
import { Calendar, MapPin, Ticket } from 'lucide-react';
import { Link } from 'react-router';
import { Alert } from '../../ui/Alert';
import { Button } from '../../ui/Button';
import { Dialog } from '../../ui/Dialog';
import { CategoryChip } from '../../ui/CategoryChip';
import { BookingStatusBadge } from '../../ui/StatusBadge';
import { TicketStub } from '../../ui/TicketStub';
import { formatEventDate, formatPrice } from '../../ui/format';
import { useSession } from '../auth/SessionProvider';
import { cancelBooking, fetchMyBookings, type MyBooking } from './bookings-api';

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
      if (state.bookings.length === 0) return <NoBookings />;
      return <BookingList initialBookings={state.bookings} />;
  }
}

function BookingList({ initialBookings }: { initialBookings: MyBooking[] }) {
  const { apiClient } = useSession();
  const [bookings, setBookings] = useState(initialBookings);
  const [pending, setPending] = useState<MyBooking | null>(null);
  const [isCancelling, setIsCancelling] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  function closeDialog() {
    setPending(null);
    setErrorMessage(null);
  }

  async function confirmCancel(booking: MyBooking) {
    setIsCancelling(true);
    setErrorMessage(null);
    try {
      const cancelled = await cancelBooking(apiClient, booking.id);
      setBookings((current) => current.map((item) => (item.id === cancelled.id ? cancelled : item)));
      setPending(null);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Could not cancel the booking.');
    } finally {
      setIsCancelling(false);
    }
  }

  return (
    <div className="mt-6 flex flex-col gap-4">
      {bookings.map((booking) => (
        <BookingStub key={booking.id} booking={booking} onCancel={() => setPending(booking)} />
      ))}
      {pending && (
        <CancelBookingDialog
          booking={pending}
          isCancelling={isCancelling}
          errorMessage={errorMessage}
          onKeep={closeDialog}
          onConfirm={() => confirmCancel(pending)}
        />
      )}
    </div>
  );
}

type CancelBookingDialogProps = {
  booking: MyBooking;
  isCancelling: boolean;
  errorMessage: string | null;
  onKeep: () => void;
  onConfirm: () => void;
};

function CancelBookingDialog({ booking, isCancelling, errorMessage, onKeep, onConfirm }: CancelBookingDialogProps) {
  return (
    <Dialog title="Cancel this booking?" onClose={onKeep}>
      <p>
        Cancel {booking.tickets} {booking.tickets === 1 ? 'ticket' : 'tickets'} for {booking.event.name}? The seats go
        back on sale.
      </p>
      {errorMessage && <Alert>{errorMessage}</Alert>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" autoFocus onClick={onKeep}>
          Keep booking
        </Button>
        <Button type="button" variant="destructive" disabled={isCancelling} onClick={onConfirm}>
          Cancel booking
        </Button>
      </div>
    </Dialog>
  );
}

function BookingStub({ booking, onCancel }: { booking: MyBooking; onCancel: () => void }) {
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
          <CancelControl booking={booking} onCancel={onCancel} />
        </>
      }
    />
  );
}

function CancelControl({ booking, onCancel }: { booking: MyBooking; onCancel: () => void }) {
  const reason = notCancellableReason(booking);
  if (reason) return <p className="text-sm text-text-muted">{reason}</p>;
  return (
    <Button type="button" variant="destructive" onClick={onCancel}>
      Cancel
    </Button>
  );
}

function notCancellableReason(booking: MyBooking): string | null {
  if (booking.status === 'cancelled') {
    return booking.cancelReason === 'Event cancelled' ? 'Event was cancelled' : 'Booking cancelled';
  }
  return new Date(booking.event.startsAt).getTime() <= Date.now() ? 'Event has started' : null;
}

function NoBookings() {
  return (
    <div className="mt-6 flex flex-col items-center gap-3 rounded-lg bg-surface px-6 py-12 text-text-muted">
      <Ticket aria-hidden="true" className="size-10" />
      <p>No bookings yet</p>
      <Link to="/events" className="font-medium text-primary underline">
        Events
      </Link>
    </div>
  );
}
