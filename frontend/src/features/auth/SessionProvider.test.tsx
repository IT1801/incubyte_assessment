import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it, vi } from 'vitest';
import { server } from '../../test/msw-server';
import { SessionProvider, useSession } from './SessionProvider';
import type { AuthSession } from './types';

const session: AuthSession = {
  accessToken: 'access-token',
  user: { id: 'user-1', name: 'Ana Silva', email: 'ana@example.com', role: 'user' },
};

function Probe() {
  const { user, signIn } = useSession();
  return (
    <>
      <p>{user ? `Signed in as ${user.name}` : 'Signed out'}</p>
      <button type="button" onClick={() => signIn(session)}>
        Sign in
      </button>
    </>
  );
}

describe('SessionProvider', () => {
  it('clears the local session and does not reject when the logout request fails', async () => {
    server.use(http.post('/api/auth/logout', () => new HttpResponse(null, { status: 500 })));
    const unhandled = vi.fn();
    process.on('unhandledRejection', unhandled);
    let signOutResult: Promise<void> | undefined;
    function Capture() {
      const { signOut } = useSession();
      return (
        <button type="button" onClick={() => (signOutResult = signOut())}>
          Raw sign out
        </button>
      );
    }
    const user = userEvent.setup();
    render(
      <SessionProvider>
        <Probe />
        <Capture />
      </SessionProvider>,
    );
    await user.click(await screen.findByRole('button', { name: 'Sign in' }));
    expect(await screen.findByText('Signed in as Ana Silva')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Raw sign out' }));

    await expect(signOutResult).resolves.toBeUndefined();
    await waitFor(() => expect(screen.getByText('Signed out')).toBeInTheDocument());
    process.off('unhandledRejection', unhandled);
    expect(unhandled).not.toHaveBeenCalled();
  });
});
