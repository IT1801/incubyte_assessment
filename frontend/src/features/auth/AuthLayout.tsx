import type { ReactNode } from 'react';

export function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-screen bg-bg text-text lg:grid-cols-2">
      <aside aria-hidden="true" className="relative hidden overflow-hidden bg-surface-muted p-12 lg:flex lg:flex-col lg:justify-between">
        <span className="font-display text-xl font-bold">Box Office</span>
        <p className="max-w-md font-display text-5xl leading-tight font-bold">Your next night out starts with a ticket.</p>
        <div className="absolute -right-24 -bottom-24 h-80 w-xl -rotate-12 rounded-md border-2 border-dashed border-secondary" />
      </aside>
      <main className="flex flex-col items-center justify-center gap-8 px-4 py-12">
        <span className="font-display text-xl font-bold lg:hidden">Box Office</span>
        <div className="w-full max-w-md rounded-xl border border-border bg-surface p-6 md:p-8">{children}</div>
      </main>
    </div>
  );
}
