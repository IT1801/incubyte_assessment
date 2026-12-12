import { render, screen, within } from '@testing-library/react';
import { useEffect } from 'react';
import { MemoryRouter } from 'react-router';
import { describe, expect, it } from 'vitest';
import { SessionProvider, useSession } from '../features/auth/SessionProvider';
import type { AuthSession } from '../features/auth/types';
import { AppShell } from './AppShell';

const session: AuthSession = {
  accessToken: 'access-token',
  user: { id: 'user-1', name: 'Ana Silva', email: 'ana@example.com', role: 'user' },
};

function SignedInAs({ session }: { session: AuthSession }) {
  const { signIn } = useSession();
  useEffect(() => signIn(session), [signIn, session]);
  return null;
}

function renderSignedInShell() {
  render(
    <SessionProvider>
      <SignedInAs session={session} />
      <MemoryRouter initialEntries={['/events']}>
        <AppShell />
      </MemoryRouter>
    </SessionProvider>,
  );
}

describe('AppShell', () => {
  it('shows the wordmark, an Events nav link, the user name and a theme toggle in the header', async () => {
    renderSignedInShell();

    const header = screen.getByRole('banner');
    expect(within(header).getByRole('link', { name: 'Box Office' })).toBeInTheDocument();
    const nav = within(header).getByRole('navigation');
    expect(within(nav).getByRole('link', { name: 'Events' })).toHaveAttribute('href', '/events');
    expect(await within(header).findByText('Ana Silva')).toBeInTheDocument();
    expect(within(header).getByRole('button', { name: /^Switch to (dark|light) theme$/ })).toBeInTheDocument();
  });

  it('starts with a "Skip to content" link that targets the main content', () => {
    renderSignedInShell();

    const skipLink = screen.getAllByRole('link')[0];
    expect(skipLink).toHaveTextContent('Skip to content');
    const targetId = skipLink?.getAttribute('href')?.replace('#', '') ?? '';
    expect(screen.getByRole('main')).toHaveAttribute('id', targetId);
    expect(targetId).not.toBe('');
  });
});
