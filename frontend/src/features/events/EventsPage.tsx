import { useState } from 'react';
import { Ticket } from 'lucide-react';
import { Alert } from '../../ui/Alert';
import { useSession } from '../auth/SessionProvider';
import { Button } from '../../ui/Button';
import { useToast } from '../../ui/Toast';
import { TicketStubSkeleton } from '../../ui/TicketStubSkeleton';
import { bookTickets } from './book-api';
import { EventStubCard } from './EventStubCard';
import type { UpcomingEvent } from './types';
import { useUpcomingEvents } from './useUpcomingEvents';

const SKELETON_COUNT = 3;

export function EventsPage() {
  const upcomingEvents = useUpcomingEvents();

  return (
    <>
      <h1 className="font-display text-3xl font-bold text-text">Events</h1>
      <UpcomingEventsContent upcomingEvents={upcomingEvents} />
    </>
  );
}

function UpcomingEventsContent({ upcomingEvents }: { upcomingEvents: ReturnType<typeof useUpcomingEvents> }) {
  switch (upcomingEvents.status) {
    case 'loading':
      return <LoadingEvents />;
    case 'error':
      return <EventsLoadError onRetry={upcomingEvents.reload} />;
    case 'loaded':
      return <UpcomingEventList events={upcomingEvents.events} />;
  }
}

function EventsLoadError({ onRetry }: { onRetry: () => void }) {
  return (
    <Alert
      action={
        <Button type="button" variant="outline" onClick={onRetry}>
          Try again
        </Button>
      }
    >
      Could not load events.
    </Alert>
  );
}

function UpcomingEventList({ events }: { events: UpcomingEvent[] }) {
  if (events.length === 0) return <NoUpcomingEvents />;
  return (
    <div className="grid grid-cols-1 gap-4 md:gap-6 xl:grid-cols-2">
      {events.map((event) => (
        <BookableEventCard key={event.id} event={event} />
      ))}
    </div>
  );
}

function BookableEventCard({ event }: { event: UpcomingEvent }) {
  const { apiClient } = useSession();
  const showToast = useToast();
  const [seatsAvailable, setSeatsAvailable] = useState(event.seatsAvailable);
  const [isBooking, setIsBooking] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string>();

  async function book(tickets: number) {
    setIsBooking(true);
    setErrorMessage(undefined);
    try {
      await bookTickets(apiClient, event.id, tickets);
      setSeatsAvailable((seats) => seats - tickets);
      showToast(tickets === 1 ? 'Booked 1 ticket' : `Booked ${tickets} tickets`);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Could not book the tickets.');
    } finally {
      setIsBooking(false);
    }
  }

  return (
    <EventStubCard
      event={{ ...event, seatsAvailable }} isBooking={isBooking}
      errorMessage={errorMessage}
      onBook={book}
    />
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
