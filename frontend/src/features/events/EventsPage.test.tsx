import { screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { server } from '../../test/msw-server';
import { renderSignedIn } from '../../test/render-signed-in';
import { EventsPage } from './EventsPage';

describe('EventsPage', () => {
  it('shows skeleton stubs while the events are loading', async () => {
    server.use(http.get('/api/events', () => new Promise<never>(() => {})));

    renderSignedIn(<EventsPage />);

    expect((await screen.findAllByTestId('ticket-stub-skeleton')).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByRole('status')).toHaveTextContent('Loading events…');
  });

  it("shows a ticket icon and 'No upcoming events yet' when there are no upcoming events", async () => {
    server.use(http.get('/api/events', () => HttpResponse.json([])));

    renderSignedIn(<EventsPage />);

    const message = await screen.findByText('No upcoming events yet');
    expect(message.parentElement?.querySelector('svg.lucide-ticket[aria-hidden="true"]')).toBeInTheDocument();
    expect(screen.queryAllByTestId('ticket-stub-skeleton')).toHaveLength(0);
    expect(screen.queryByText('Loading events…')).not.toBeInTheDocument();
  });
});
