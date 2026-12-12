import type { ReactNode } from 'react';
import { Wordmark } from '../../ui/Wordmark';

export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-screen bg-bg text-text lg:grid-cols-2">
      <aside aria-hidden="true" className="relative hidden overflow-hidden bg-surface-muted p-12 lg:flex lg:flex-col lg:justify-between">
        <Wordmark />
        <p className="max-w-md font-display text-5xl leading-tight font-bold">Your next night out starts with a ticket.</p>
        <div className="absolute -right-24 -bottom-24 h-80 w-xl -rotate-12 rounded-md border-2 border-dashed border-secondary" />
      </aside>
      <main className="flex flex-col items-center justify-center gap-8 px-4 py-12">
        <Wordmark className="lg:hidden" />
        <div className="w-full max-w-md rounded-xl border border-border bg-surface p-6 md:p-8">{children}</div>
      </main>
    </div>
  );
}
