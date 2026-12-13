import { useState } from 'react';
import { Ticket } from 'lucide-react';
import { useSearchParams } from 'react-router';
import { Alert } from '../../ui/Alert';
import { useSession } from '../auth/SessionProvider';
import { Button } from '../../ui/Button';
import { Drawer } from '../../ui/Drawer';
import { useToast } from '../../ui/Toast';
import { TicketStubSkeleton } from '../../ui/TicketStubSkeleton';
import { bookTickets } from './book-api';
import { ActiveFilterChips } from './ActiveFilterChips';
import { EventStubCard } from './EventStubCard';
import { FilterPanel } from './FilterPanel';
import { NO_FILTERS, countActiveFilters, filtersFromSearchParams, toSearchParams, type EventFilters } from './filters';
import type { UpcomingEvent } from './types';
import { useUpcomingEvents } from './useUpcomingEvents';

const SKELETON_COUNT = 3;

export function EventsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = filtersFromSearchParams(searchParams);
  const setFilters = (next: EventFilters) => setSearchParams(toSearchParams(next), { replace: true });
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const upcomingEvents = useUpcomingEvents(filters);
  const activeCount = countActiveFilters(filters);

  return (
    <>
      <h1 className="font-display text-3xl font-bold text-text">Events</h1>
      <div className="mt-6 flex flex-col gap-6 lg:flex-row lg:items-start">
        <aside aria-label="Filters" className="hidden w-70 shrink-0 lg:sticky lg:top-6 lg:block">
          <FilterPanel filters={filters} onChange={setFilters} />
        </aside>
        <div className="flex min-w-0 flex-1 flex-col gap-4">
          <Button type="button" variant="outline" className="self-start lg:hidden" onClick={() => setIsDrawerOpen(true)}>
            {activeCount > 0 ? `Filters (${activeCount})` : 'Filters'}
          </Button>
          <ActiveFilterChips filters={filters} onChange={setFilters} />
          <UpcomingEventsContent
            upcomingEvents={upcomingEvents}
            hasFilters={activeCount > 0}
            onClearFilters={() => setFilters(NO_FILTERS)}
          />
        </div>
      </div>
      {isDrawerOpen && (
        <Drawer
          title="Filters"
          onClose={() => setIsDrawerOpen(false)}
          footer={
            <>
              <Button type="button" variant="outline" onClick={() => setFilters(NO_FILTERS)}>
                Reset
              </Button>
              <Button type="button" onClick={() => setIsDrawerOpen(false)}>
                Apply
              </Button>
            </>
          }
        >
          <FilterPanel filters={filters} onChange={setFilters} />
        </Drawer>
      )}
    </>
  );
}

type UpcomingEventsContentProps = {
  upcomingEvents: ReturnType<typeof useUpcomingEvents>;
  hasFilters: boolean;
  onClearFilters: () => void;
};

function UpcomingEventsContent({ upcomingEvents, hasFilters, onClearFilters }: UpcomingEventsContentProps) {
  switch (upcomingEvents.status) {
    case 'loading':
      return <LoadingEvents />;
    case 'error':
      return <EventsLoadError message={upcomingEvents.message} onRetry={upcomingEvents.reload} />;
    case 'loaded':
      return (
        <UpcomingEventList events={upcomingEvents.events} hasFilters={hasFilters} onClearFilters={onClearFilters} />
      );
  }
}

function EventsLoadError({ message, onRetry }: { message?: string; onRetry: () => void }) {
  return (
    <Alert
      action={
        <Button type="button" variant="outline" onClick={onRetry}>
          Try again
        </Button>
      }
    >
      {message ?? 'Could not load events.'}
    </Alert>
  );
}

function UpcomingEventList({
  events,
  hasFilters,
  onClearFilters,
}: {
  events: UpcomingEvent[];
  hasFilters: boolean;
  onClearFilters: () => void;
}) {
  if (events.length === 0) return hasFilters ? <NoMatchingEvents onClear={onClearFilters} /> : <NoUpcomingEvents />;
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

function NoMatchingEvents({ onClear }: { onClear: () => void }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-lg bg-surface px-6 py-12 text-text-muted">
      <Ticket aria-hidden="true" className="size-10" />
      <p>No events match your filters</p>
      <Button type="button" variant="outline" onClick={onClear}>
        Clear filters
      </Button>
    </div>
  );
}
