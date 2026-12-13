import { useEffect, useId, useState } from 'react';
import { Alert } from '../../ui/Alert';
import { Button } from '../../ui/Button';
import { CategoryChip } from '../../ui/CategoryChip';
import { useToast } from '../../ui/Toast';
import { formatEventDate, formatPrice } from '../../ui/format';
import { useSession } from '../auth/SessionProvider';
import { createEvent, fetchAdminEvents, type AdminEvent, type NewEventInput } from './admin-api';
import { EventForm } from './EventForm';

type EventsState = { status: 'loading' } | { status: 'loaded'; events: AdminEvent[] } | { status: 'error' };

export function AdminEventsPage() {
  const { apiClient } = useSession();
  const [state, setState] = useState<EventsState>({ status: 'loading' });

  useEffect(() => {
    let isCurrent = true;
    fetchAdminEvents(apiClient).then(
      (events) => isCurrent && setState({ status: 'loaded', events }),
      () => isCurrent && setState({ status: 'error' }),
    );
    return () => {
      isCurrent = false;
    };
  }, [apiClient]);

  return (
    <>
      <div className="flex items-center gap-3">
        <h1 className="font-display text-3xl font-bold text-text">Manage events</h1>
        <span className="rounded-full bg-surface-muted px-3 py-1 text-xs font-semibold tracking-wide text-text uppercase">
          Admin
        </span>
      </div>
      <AdminEventsContent state={state} />
    </>
  );
}

function AdminEventsContent({ state }: { state: EventsState }) {
  switch (state.status) {
    case 'loading':
      return (
        <p role="status" className="sr-only">
          Loading events…
        </p>
      );
    case 'error':
      return <Alert>Could not load events.</Alert>;
    case 'loaded':
      return <ManagedEvents initialEvents={state.events} />;
  }
}

function ManagedEvents({ initialEvents }: { initialEvents: AdminEvent[] }) {
  const { apiClient } = useSession();
  const showToast = useToast();
  const [events, setEvents] = useState(initialEvents);
  const [isAdding, setIsAdding] = useState(false);

  async function addEvent(input: NewEventInput) {
    const created = await createEvent(apiClient, input);
    setEvents((current) => [...current, created].sort(bySoonestFirst));
    setIsAdding(false);
    showToast('Event created');
  }

  return (
    <div className="mt-6 flex flex-col gap-4">
      <Button type="button" className="self-start" onClick={() => setIsAdding(true)}>
        Add event
      </Button>
      <EventsTable events={events} />
      <EventCards events={events} />
      {isAdding && <EventForm title="Add event" onSubmit={addEvent} onClose={() => setIsAdding(false)} />}
    </div>
  );
}

function bySoonestFirst(a: AdminEvent, b: AdminEvent): number {
  return new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime();
}

function PastLabel() {
  return (
    <span className="ml-2 rounded-full bg-surface-muted px-2 py-0.5 text-xs font-semibold text-text-muted uppercase">
      Past
    </span>
  );
}

function EventsTable({ events }: { events: AdminEvent[] }) {
  return (
    <table aria-label="Events" className="hidden w-full text-left lg:table">
      <thead className="text-sm text-text-muted">
        <tr>
          <th className="p-2">Code</th>
          <th className="p-2">Name</th>
          <th className="p-2">Category</th>
          <th className="p-2">Date</th>
          <th className="p-2">Price</th>
          <th className="p-2">Seats</th>
        </tr>
      </thead>
      <tbody>
        {events.map((event) => (
          <tr key={event.id} className="border-t border-border">
            <td className="p-2 tabular-nums">{event.code}</td>
            <td className="p-2 font-medium">
              {event.name}
              {event.isPast && <PastLabel />}
              <span className="block text-sm font-normal text-text-muted">{event.venue}</span>
            </td>
            <td className="p-2">
              <CategoryChip category={event.category} />
            </td>
            <td className="p-2">{formatEventDate(event.startsAt)}</td>
            <td className="p-2 tabular-nums">{formatPrice(event.price)}</td>
            <td className="p-2 tabular-nums">{event.seatsAvailable}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function EventCards({ events }: { events: AdminEvent[] }) {
  return (
    <ul aria-label="Events" className="flex flex-col gap-4 lg:hidden">
      {events.map((event) => (
        <EventCard key={event.id} event={event} />
      ))}
    </ul>
  );
}

function EventCard({ event }: { event: AdminEvent }) {
  const nameId = useId();
  return (
    <li aria-labelledby={nameId} className="flex flex-col gap-2 rounded-lg bg-surface p-4">
      <CategoryChip category={event.category} />
      <h2 id={nameId} className="font-display text-lg font-semibold">
        {event.name}
        {event.isPast && <PastLabel />}
      </h2>
      <p className="text-sm tabular-nums text-text-muted">{event.code}</p>
      <p className="text-sm">{event.venue}</p>
      <p className="text-sm">{formatEventDate(event.startsAt)}</p>
      <p className="text-sm tabular-nums">
        {formatPrice(event.price)} · {event.seatsAvailable} seats
      </p>
    </li>
  );
}
