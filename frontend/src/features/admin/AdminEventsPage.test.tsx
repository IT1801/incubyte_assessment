import { screen, waitForElementToBeRemoved, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { Route, Routes } from 'react-router';
import { describe, expect, it } from 'vitest';
import { server } from '../../test/msw-server';
import { defaultSession, renderSignedIn } from '../../test/render-signed-in';
import { formatEventDate, formatPrice } from '../../ui/format';
import type { AuthSession } from '../auth/types';
import { AdminEventsPage } from './AdminEventsPage';
import type { AdminEvent } from './admin-api';
import { RequireAdmin } from './RequireAdmin';

const adminSession: AuthSession = {
  accessToken: 'admin-token',
  user: { id: 'admin-1', name: 'Ada Admin', email: 'ada@example.com', role: 'admin' },
};

const upcomingEvent: AdminEvent = {
  id: 'event-1',
  code: 'ZF-001',
  name: 'Zeta Fest',
  venue: 'Harbour Arena',
  category: 'concert',
  startsAt: '2099-01-10T19:00:00.000Z',
  price: 45,
  seatsAvailable: 120,
  isPast: false,
};

const pastEvent: AdminEvent = {
  ...upcomingEvent,
  id: 'event-2',
  code: 'OLD-002',
  name: 'Old Expo',
  startsAt: '2020-02-05T09:00:00.000Z',
  price: 80,
  seatsAvailable: 0,
  isPast: true,
};

describe('AdminEventsPage', () => {
  it('lists every event in a table and as cards, labelling past events', async () => {
    server.use(http.get('/api/admin/events', () => HttpResponse.json([pastEvent, upcomingEvent])));

    renderSignedIn(<AdminEventsPage />, adminSession);

    const table = await screen.findByRole('table', { name: 'Events' });
    const upcomingRow = within(table).getByRole('row', { name: /Zeta Fest/ });
    expect(within(upcomingRow).getByText('ZF-001')).toBeInTheDocument();
    expect(within(upcomingRow).getByText('Harbour Arena')).toBeInTheDocument();
    expect(within(upcomingRow).getByText(formatEventDate(upcomingEvent.startsAt))).toBeInTheDocument();
    expect(within(upcomingRow).getByText(formatPrice(45))).toBeInTheDocument();
    expect(within(upcomingRow).getByText('120')).toBeInTheDocument();
    expect(within(upcomingRow).queryByText('Past')).not.toBeInTheDocument();
    expect(within(within(table).getByRole('row', { name: /Old Expo/ })).getByText('Past')).toBeInTheDocument();

    const cards = screen.getByRole('list', { name: 'Events' });
    expect(within(cards).getAllByRole('listitem')).toHaveLength(2);
    expect(within(within(cards).getByRole('listitem', { name: /Old Expo/ })).getByText('Past')).toBeInTheDocument();
  });
});

describe('AdminEventsPage add event form', () => {
  async function openAddEventForm() {
    const user = userEvent.setup();
    renderSignedIn(<AdminEventsPage />, adminSession);
    await screen.findByRole('table', { name: 'Events' });
    await user.click(screen.getByRole('button', { name: 'Add event' }));
    return { user, form: screen.getByRole('dialog', { name: 'Add event' }) };
  }

  async function fillValidEvent(user: ReturnType<typeof userEvent.setup>, form: HTMLElement) {
    await user.type(within(form).getByLabelText('Code'), 'new-001');
    await user.type(within(form).getByLabelText('Name'), 'New Gig');
    await user.selectOptions(within(form).getByLabelText('Category'), 'theatre');
    await user.type(within(form).getByLabelText('Venue'), 'Small Hall');
    await user.type(within(form).getByLabelText('Date and time'), '2099-03-04T18:30');
    await user.type(within(form).getByLabelText('Price (₹)'), '12.5');
    await user.type(within(form).getByLabelText('Seats'), '40');
  }

  it('creates an event from the three-section form, then shows a toast and the new event in the list', async () => {
    const created: AdminEvent = {
      ...upcomingEvent,
      id: 'event-9',
      code: 'NEW-001',
      name: 'New Gig',
      venue: 'Small Hall',
      category: 'theatre',
      price: 12.5,
      seatsAvailable: 40,
    };
    let sentBody: unknown;
    server.use(
      http.get('/api/admin/events', () => HttpResponse.json([upcomingEvent])),
      http.post('/api/events', async ({ request }) => {
        sentBody = await request.json();
        return HttpResponse.json(created, { status: 201 });
      }),
    );
    const { user, form } = await openAddEventForm();
    for (const section of ['Basics', 'When & where', 'Pricing & seats']) {
      expect(within(form).getByRole('group', { name: section })).toBeInTheDocument();
    }

    await fillValidEvent(user, form);
    await user.click(within(form).getByRole('button', { name: 'Save' }));

    expect(await screen.findByText('Event created')).toBeInTheDocument();
    expect(sentBody).toEqual({
      code: 'new-001',
      name: 'New Gig',
      venue: 'Small Hall',
      category: 'theatre',
      startsAt: new Date('2099-03-04T18:30').toISOString(),
      price: 12.5,
      seatsAvailable: 40,
    });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(within(screen.getByRole('table', { name: 'Events' })).getByRole('row', { name: /New Gig/ })).toBeInTheDocument();
  });

  it('shows API field errors next to their fields and keeps the form open', async () => {
    server.use(
      http.get('/api/admin/events', () => HttpResponse.json([])),
      http.post('/api/events', () =>
        HttpResponse.json(
          { error: { code: 'EVENT_CODE_TAKEN', message: 'Taken', fields: { code: 'Event code already exists' } } },
          { status: 409 },
        ),
      ),
    );
    const { user, form } = await openAddEventForm();

    await fillValidEvent(user, form);
    await user.click(within(form).getByRole('button', { name: 'Save' }));

    const codeField = await within(form).findByLabelText('Code');
    expect(codeField).toBeInvalid();
    expect(codeField).toHaveAccessibleDescription('Event code already exists');
    expect(screen.getByRole('dialog', { name: 'Add event' })).toBeInTheDocument();
  });
});

describe('AdminEventsPage edit event', () => {
  it('edits an event in the same form without a seats field and updates the list', async () => {
    const user = userEvent.setup();
    let sentBody: unknown;
    server.use(
      http.get('/api/admin/events', () => HttpResponse.json([upcomingEvent])),
      http.put('/api/events/event-1', async ({ request }) => {
        sentBody = await request.json();
        return HttpResponse.json({ ...upcomingEvent, name: 'Zeta Fest Reloaded' });
      }),
    );
    renderSignedIn(<AdminEventsPage />, adminSession);
    const table = await screen.findByRole('table', { name: 'Events' });

    await user.click(within(table).getByRole('button', { name: 'Edit Zeta Fest' }));

    const form = screen.getByRole('dialog', { name: 'Edit event' });
    expect(within(form).getByLabelText('Code')).toHaveValue('ZF-001');
    expect(within(form).getByLabelText('Price (₹)')).toHaveValue(45);
    expect(within(form).queryByLabelText('Seats')).not.toBeInTheDocument();
    await user.clear(within(form).getByLabelText('Name'));
    await user.type(within(form).getByLabelText('Name'), 'Zeta Fest Reloaded');
    await user.click(within(form).getByRole('button', { name: 'Save' }));

    expect(await within(table).findByRole('row', { name: /Zeta Fest Reloaded/ })).toBeInTheDocument();
    expect(sentBody).toEqual({
      code: 'ZF-001',
      name: 'Zeta Fest Reloaded',
      venue: 'Harbour Arena',
      category: 'concert',
      startsAt: upcomingEvent.startsAt,
      price: 45,
    });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});

describe('AdminEventsPage add seats', () => {
  async function openAddSeats() {
    const user = userEvent.setup();
    renderSignedIn(<AdminEventsPage />, adminSession);
    const table = await screen.findByRole('table', { name: 'Events' });
    await user.click(within(table).getByRole('button', { name: 'Add seats to Zeta Fest' }));
    return { user, table, dialog: screen.getByRole('dialog', { name: 'Add seats' }) };
  }

  it('adds seats from a dialog that previews the new total, then shows the new seat count', async () => {
    let sentBody: unknown;
    server.use(
      http.get('/api/admin/events', () => HttpResponse.json([upcomingEvent])),
      http.post('/api/events/event-1/add-seats', async ({ request }) => {
        sentBody = await request.json();
        return HttpResponse.json({ ...upcomingEvent, seatsAvailable: 170 });
      }),
    );
    const { user, table, dialog } = await openAddSeats();

    expect(within(dialog).getByText('Current seats: 120')).toBeInTheDocument();
    await user.type(within(dialog).getByLabelText('Seats to add'), '50');
    expect(within(dialog).getByText('New total: 170')).toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Add seats' }));

    expect(await within(within(table).getByRole('row', { name: /Zeta Fest/ })).findByText('170')).toBeInTheDocument();
    expect(sentBody).toEqual({ seats: 50 });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('asks for a whole number of at least 1 without calling the API', async () => {
    let wasCalled = false;
    server.use(
      http.get('/api/admin/events', () => HttpResponse.json([upcomingEvent])),
      http.post('/api/events/event-1/add-seats', () => {
        wasCalled = true;
        return HttpResponse.json(upcomingEvent);
      }),
    );
    const { user, dialog } = await openAddSeats();

    await user.type(within(dialog).getByLabelText('Seats to add'), '0');
    await user.click(within(dialog).getByRole('button', { name: 'Add seats' }));

    expect(within(dialog).getByLabelText('Seats to add')).toHaveAccessibleDescription('Enter a whole number of at least 1');
    expect(wasCalled).toBe(false);
  });
});

describe('AdminEventsPage delete event', () => {
  it('asks for confirmation, warning that confirmed bookings are cancelled, then removes the event', async () => {
    const user = userEvent.setup();
    let wasDeleted = false;
    server.use(
      http.get('/api/admin/events', () => HttpResponse.json([upcomingEvent, pastEvent])),
      http.delete('/api/events/event-1', () => {
        wasDeleted = true;
        return new HttpResponse(null, { status: 204 });
      }),
    );
    renderSignedIn(<AdminEventsPage />, adminSession);
    const table = await screen.findByRole('table', { name: 'Events' });

    await user.click(within(table).getByRole('button', { name: 'Delete Zeta Fest' }));

    const dialog = screen.getByRole('dialog', { name: 'Delete event' });
    expect(within(dialog).getByText(/Zeta Fest/)).toBeInTheDocument();
    expect(within(dialog).getByText(/ZF-001/)).toBeInTheDocument();
    expect(within(dialog).getByText(/confirmed bookings will be cancelled/i)).toBeInTheDocument();
    expect(wasDeleted).toBe(false);
    await user.click(within(dialog).getByRole('button', { name: 'Delete event' }));

    await waitForElementToBeRemoved(() => within(table).queryByRole('row', { name: /Zeta Fest/ }));
    expect(wasDeleted).toBe(true);
    expect(within(table).getByRole('row', { name: /Old Expo/ })).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});

describe('RequireAdmin', () => {
  function renderAt(session: AuthSession) {
    renderSignedIn(
      <Routes>
        <Route element={<RequireAdmin />}>
          <Route index element={<p>Admin area</p>} />
        </Route>
        <Route path="/events" element={<p>Events page</p>} />
      </Routes>,
      session,
    );
  }

  it('lets admins through', async () => {
    renderAt(adminSession);

    expect(await screen.findByText('Admin area')).toBeInTheDocument();
  });

  it('redirects non-admins to Events', async () => {
    renderAt(defaultSession);

    expect(await screen.findByText('Events page')).toBeInTheDocument();
    expect(screen.queryByText('Admin area')).not.toBeInTheDocument();
  });
});
