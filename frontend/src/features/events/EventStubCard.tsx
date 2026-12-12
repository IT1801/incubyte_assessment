import { useId } from 'react';
import { TicketStub } from '../../ui/TicketStub';
import type { UpcomingEvent } from './types';

export function EventStubCard({ event }: { event: UpcomingEvent }) {
  const nameId = useId();
  return (
    <TicketStub
      labelledBy={nameId}
      main={
        <h2 id={nameId} className="font-display text-xl font-semibold text-text">
          {event.name}
        </h2>
      }
    />
  );
}
