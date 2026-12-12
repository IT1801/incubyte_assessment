import { useId } from 'react';
import { Calendar, MapPin } from 'lucide-react';
import { CategoryChip } from '../../ui/CategoryChip';
import { SeatsLeftBadge, SoldOutBadge } from '../../ui/StatusBadge';
import { TicketStub } from '../../ui/TicketStub';
import { formatEventDate, formatPrice } from '../../ui/format';
import type { UpcomingEvent } from './types';

export function EventStubCard({ event }: { event: UpcomingEvent }) {
  const nameId = useId();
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
        </>
      }
    />
  );
}
