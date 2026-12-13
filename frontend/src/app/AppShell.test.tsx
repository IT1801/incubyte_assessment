import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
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

function renderSignedInShell(signedInSession: AuthSession = session) {
  render(
    <SessionProvider>
      <SignedInAs session={signedInSession} />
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
    expect(within(nav).getByRole('link', { name: 'My Bookings' })).toHaveAttribute('href', '/bookings');
    expect(await within(header).findByText('Ana Silva')).toBeInTheDocument();
    expect(within(header).getByRole('button', { name: /^Switch to (dark|light) theme$/ })).toBeInTheDocument();
  });

  it('shows the Admin nav link to admins only', async () => {
    renderSignedInShell(session);
    const nav = within(screen.getByRole('banner')).getByRole('navigation');
    await within(screen.getByRole('banner')).findByText('Ana Silva');
    expect(within(nav).queryByRole('link', { name: 'Admin' })).not.toBeInTheDocument();
  });

  it('links admins to the Admin screen', async () => {
    renderSignedInShell({ ...session, user: { ...session.user, role: 'admin' } });
    const nav = within(screen.getByRole('banner')).getByRole('navigation');
    expect(await within(nav).findByRole('link', { name: 'Admin' })).toHaveAttribute('href', '/admin');
  });

  it('starts with a "Skip to content" link that targets the main content', () => {
    renderSignedInShell();

    const skipLink = screen.getAllByRole('link')[0];
    expect(skipLink).toHaveTextContent('Skip to content');
    const targetId = skipLink?.getAttribute('href')?.replace('#', '') ?? '';
    expect(screen.getByRole('main')).toHaveAttribute('id', targetId);
    expect(targetId).not.toBe('');
  });

  it('shows an "Admin" badge with an icon next to the name of an admin', async () => {
    renderSignedInShell({
      accessToken: 'access-token',
      user: { id: 'admin-1', name: 'Asha Admin', email: 'admin@example.com', role: 'admin' },
    });

    const header = screen.getByRole('banner');
    const name = await within(header).findByText('Asha Admin');
    const badge = within(header).getByTestId('admin-badge');
    expect(badge).toHaveTextContent(/^Admin$/);
    expect(badge.querySelector('svg[aria-hidden="true"]')).not.toBeNull();
    expect(badge.parentElement).toBe(name.parentElement);
  });

  it('shows no "Admin" badge for a regular user', async () => {
    renderSignedInShell();

    const header = screen.getByRole('banner');
    await within(header).findByText('Ana Silva');
    expect(within(header).queryByTestId('admin-badge')).not.toBeInTheDocument();
    expect(within(header).queryByText('Admin', { exact: true })).not.toBeInTheDocument();
  });

  it('opens a user menu with a "Log out" action from the trigger showing the user name', async () => {
    const user = userEvent.setup();
    renderSignedInShell();

    const header = screen.getByRole('banner');
    const trigger = await within(header).findByRole('button', { name: /Ana Silva/ });
    expect(trigger).toHaveAttribute('aria-haspopup', 'menu');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('menuitem', { name: 'Log out' })).not.toBeInTheDocument();

    await user.click(trigger);

    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    const menu = screen.getByRole('menu');
    expect(within(menu).getByRole('menuitem', { name: 'Log out' })).toBeInTheDocument();
  });
});
