import { useEffect, useId, useState } from 'react';
import { Alert } from '../../ui/Alert';
import { Button } from '../../ui/Button';
import { CategoryChip } from '../../ui/CategoryChip';
import { useToast } from '../../ui/Toast';
import { formatEventDate, formatPrice } from '../../ui/format';
import { useSession } from '../auth/SessionProvider';
import { addSeats, createEvent, deleteEvent, fetchAdminEvents, updateEvent, type AdminEvent, type EventDetails } from './admin-api';
import { AddSeatsDialog } from './AddSeatsDialog';
import { DeleteEventDialog } from './DeleteEventDialog';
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
  const [editing, setEditing] = useState<AdminEvent | null>(null);
  const [addingSeatsTo, setAddingSeatsTo] = useState<AdminEvent | null>(null);
  const [deleting, setDeleting] = useState<AdminEvent | null>(null);

  async function addEvent(details: EventDetails, seatsAvailable: number | undefined) {
    const created = await createEvent(apiClient, { ...details, seatsAvailable: seatsAvailable ?? 0 });
    setEvents((current) => [...current, created].sort(bySoonestFirst));
    setIsAdding(false);
    showToast('Event created');
  }

  async function saveEdit(event: AdminEvent, details: EventDetails) {
    const updated = await updateEvent(apiClient, event.id, details);
    setEvents((current) => current.map((item) => (item.id === updated.id ? updated : item)).sort(bySoonestFirst));
    setEditing(null);
    showToast('Event updated');
  }

  async function saveSeats(event: AdminEvent, seats: number) {
    const updated = await addSeats(apiClient, event.id, seats);
    setEvents((current) => current.map((item) => (item.id === updated.id ? updated : item)));
    setAddingSeatsTo(null);
    showToast('Seats added');
  }

  async function confirmDelete(event: AdminEvent) {
    await deleteEvent(apiClient, event.id);
    setEvents((current) => current.filter((item) => item.id !== event.id));
    setDeleting(null);
    showToast('Event deleted');
  }

  const rowActions = { onEdit: setEditing, onAddSeats: setAddingSeatsTo, onDelete: setDeleting };

  return (
    <div className="mt-6 flex flex-col gap-4">
      <Button type="button" className="self-start" onClick={() => setIsAdding(true)}>
        Add event
      </Button>
      <EventsTable events={events} {...rowActions} />
      <EventCards events={events} {...rowActions} />
      {isAdding && <EventForm title="Add event" onSubmit={addEvent} onClose={() => setIsAdding(false)} />}
      {deleting && (
        <DeleteEventDialog event={deleting} onDelete={() => confirmDelete(deleting)} onClose={() => setDeleting(null)} />
      )}
      {addingSeatsTo && (
        <AddSeatsDialog
          event={addingSeatsTo}
          onAddSeats={(seats) => saveSeats(addingSeatsTo, seats)}
          onClose={() => setAddingSeatsTo(null)}
        />
      )}
      {editing && (
        <EventForm
          title="Edit event"
          initialEvent={editing}
          onSubmit={(details) => saveEdit(editing, details)}
          onClose={() => setEditing(null)}
        />
      )}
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

type RowActions = {
  onEdit: (event: AdminEvent) => void; onAddSeats: (event: AdminEvent) => void;
  onDelete: (event: AdminEvent) => void;
};

function EventsTable({ events, ...actions }: { events: AdminEvent[] } & RowActions) {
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
          <th className="p-2">Actions</th>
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
            <td className="p-2">
              <EventActions event={event} {...actions} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function EventCards({ events, ...actions }: { events: AdminEvent[] } & RowActions) {
  return (
    <ul aria-label="Events" className="flex flex-col gap-4 lg:hidden">
      {events.map((event) => (
        <EventCard key={event.id} event={event} {...actions} />
      ))}
    </ul>
  );
}

function EventCard({ event, ...actions }: { event: AdminEvent } & RowActions) {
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
      <EventActions event={event} {...actions} />
    </li>
  );
}

function EventActions({ event, onEdit, onAddSeats, onDelete }: { event: AdminEvent } & RowActions) {
  return (
    <div className="flex gap-2">
      <Button type="button" variant="outline" aria-label={`Edit ${event.name}`} onClick={() => onEdit(event)}>
        Edit
      </Button>
      <Button type="button" variant="outline" aria-label={`Add seats to ${event.name}`} onClick={() => onAddSeats(event)}>
        Add seats
      </Button>
      <Button type="button" variant="destructive" aria-label={`Delete ${event.name}`} onClick={() => onDelete(event)}>
        Delete
      </Button>
    </div>
  );
}
