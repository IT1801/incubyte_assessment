import { screen } from '@testing-library/react';
import { http } from 'msw';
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
});
