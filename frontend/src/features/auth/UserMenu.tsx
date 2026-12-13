import { ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useSession } from './SessionProvider';
import type { User } from './types';

export function UserMenu({ user }: { user: User }) {
  const [isOpen, setIsOpen] = useState(false);
  const { signOut } = useSession();
  const navigate = useNavigate();
  const logOut = () => {
    void signOut().finally(() => navigate('/login', { replace: true }));
  };
  return (
    <div className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((open) => !open)}
        className="flex min-h-11 items-center gap-2 rounded-full px-3 text-text hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
      >
        <span className="max-w-32 truncate whitespace-nowrap text-sm font-medium sm:max-w-none">{user.name}</span>
        {user.role === 'admin' && <AdminBadge />}
      </button>
      {isOpen && (
        <div
          role="menu"
          className="absolute right-0 mt-2 min-w-40 rounded-md border border-border bg-surface py-1 shadow-lg"
        >
          <button
            type="button"
            role="menuitem"
            onClick={logOut}
            className="block w-full px-4 py-2 text-left text-sm text-text hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-focus">
            Log out
          </button>
        </div>
      )}
    </div>
  );
}

function AdminBadge() {
  return (
    <span
      data-testid="admin-badge"
      className="inline-flex items-center gap-1 rounded-full bg-info-bg px-2 py-0.5 text-xs font-semibold uppercase tracking-wider text-info"
    >
      <ShieldCheck size={14} aria-hidden="true" />
      Admin
    </span>
  );
}
