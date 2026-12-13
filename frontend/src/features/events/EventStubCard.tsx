import { useId, useState } from 'react';
import { Calendar, MapPin } from 'lucide-react';
import { Button } from '../../ui/Button';
import { CategoryChip } from '../../ui/CategoryChip';
import { SeatsLeftBadge, SoldOutBadge } from '../../ui/StatusBadge';
import { MIN_TICKETS, TicketStepper, isValidTicketCount } from '../../ui/TicketStepper';
import { TicketStub } from '../../ui/TicketStub';
import { formatEventDate, formatPrice } from '../../ui/format';
import type { UpcomingEvent } from './types';

type EventStubCardProps = {
  event: UpcomingEvent;
  isBooking?: boolean;
  onBook: (tickets: number) => void;
};

export function EventStubCard({ event, isBooking = false, onBook }: EventStubCardProps) {
  const nameId = useId();
  const [requestedTickets, setTickets] = useState(1);
  const tickets = Math.max(MIN_TICKETS, Math.min(requestedTickets, event.seatsAvailable));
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
          <p className="text-xs text-text-muted tabular-nums">{event.code}</p>
        </>
      }
      stub={
        <>
          <p className="text-xs font-semibold tracking-wide text-text-muted uppercase">Price</p>
          <p className="font-display text-2xl font-semibold text-text tabular-nums">
            {formatPrice(event.price)}
          </p>
          {event.seatsAvailable === 0 ? (
            <SoldOutBadge />
          ) : (
            <SeatsLeftBadge seatsLeft={event.seatsAvailable} />
          )}
          <TicketStepper value={tickets} max={event.seatsAvailable} onChange={setTickets} />
          <p aria-live="polite" className="text-sm font-semibold text-text tabular-nums">
            Total: {formatPrice(event.price * tickets)}
          </p>
          <Button
            type="button"
            disabled={isBooking || !isValidTicketCount(tickets, event.seatsAvailable)}
            onClick={() => onBook(tickets)}
          >
            {isBooking ? 'Booking…' : 'Book'}
          </Button>
        </>
      }
    />
  );
}
