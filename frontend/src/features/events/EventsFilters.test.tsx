import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { server } from '../../test/msw-server';
import { renderSignedIn } from '../../test/render-signed-in';
import { EventsPage } from './EventsPage';
import type { UpcomingEvent } from './types';

const zetaFest: UpcomingEvent = {
  id: 'event-1',
  code: 'ZF-001',
  name: 'Zeta Fest',
  venue: 'Harbour Arena',
  category: 'concert',
  startsAt: '2099-01-10T19:00:00.000Z',
  price: 45,
  seatsAvailable: 120,
};

const alphaExpo: UpcomingEvent = {
  id: 'event-2',
  code: 'AE-002',
  name: 'Alpha Expo',
  venue: 'City Convention Centre',
  category: 'conference',
  startsAt: '2099-02-05T09:00:00.000Z',
  price: 80,
  seatsAvailable: 300,
};

function useEventsApi(searchResults: UpcomingEvent[] = [zetaFest]) {
  const searches: URL[] = [];
  server.use(
    http.get('/api/events', () => HttpResponse.json([zetaFest, alphaExpo])),
    http.get('/api/events/search', ({ request }) => {
      searches.push(new URL(request.url));
      return HttpResponse.json(searchResults);
    }),
  );
  return searches;
}

describe('EventsPage filters', () => {
  it('searches by text and category, updating the list and the Filters count', async () => {
    const searches = useEventsApi();
    const user = userEvent.setup();
    renderSignedIn(<EventsPage />);
    expect(await screen.findAllByRole('article')).toHaveLength(2);

    await user.type(screen.getByRole('searchbox', { name: 'Search events' }), 'zeta');
    await user.click(screen.getByRole('button', { name: 'Concert' }));

    await waitFor(() => {
      const lastSearch = searches[searches.length - 1];
      expect(lastSearch?.searchParams.get('q')).toBe('zeta');
      expect(lastSearch?.searchParams.getAll('category')).toEqual(['concert']);
    });
    await waitFor(() => expect(screen.getAllByRole('article')).toHaveLength(1));
    expect(screen.getByRole('article', { name: 'Zeta Fest' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Concert' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Filters (2)' })).toBeInTheDocument();
  });
});
