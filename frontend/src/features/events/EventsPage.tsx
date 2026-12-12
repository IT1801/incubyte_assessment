import { Ticket } from 'lucide-react';
import { TicketStubSkeleton } from '../../ui/TicketStubSkeleton';
import { EventStubCard } from './EventStubCard';
import type { UpcomingEvent } from './types';
import { useUpcomingEvents } from './useUpcomingEvents';

const SKELETON_COUNT = 3;

export function EventsPage() {
  const upcomingEvents = useUpcomingEvents();

  return (
    <>
      <h1 className="font-display text-3xl font-bold text-text">Events</h1>
      {upcomingEvents.status === 'loading' ? <LoadingEvents /> : <UpcomingEventList events={upcomingEvents.events} />}
    </>
  );
}

function UpcomingEventList({ events }: { events: UpcomingEvent[] }) {
  if (events.length === 0) return <NoUpcomingEvents />;
  return (
    <div className="grid grid-cols-1 gap-4 md:gap-6 xl:grid-cols-2">
      {events.map((event) => (
        <EventStubCard key={event.id} event={event} />
      ))}
    </div>
  );
}

function LoadingEvents() {
  return (
    <>
      <p role="status" className="sr-only">
        Loading events…
      </p>
      <div className="flex flex-col gap-4">
        {Array.from({ length: SKELETON_COUNT }, (_, index) => (
          <TicketStubSkeleton key={index} />
        ))}
      </div>
    </>
  );
}

function NoUpcomingEvents() {
  return (
    <div className="flex flex-col items-center gap-3 rounded-lg bg-surface px-6 py-12 text-text-muted">
      <Ticket aria-hidden="true" className="size-10" />
      <p>No upcoming events yet</p>
    </div>
  );
}
