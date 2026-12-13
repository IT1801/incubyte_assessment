import { screen, within } from '@testing-library/react';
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
