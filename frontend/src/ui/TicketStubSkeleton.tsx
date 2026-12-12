import type { CSSProperties } from 'react';
import { TICKET_STUB_NOTCH_MASK } from './ticket-stub-notches';

const notchMask: CSSProperties = { mask: TICKET_STUB_NOTCH_MASK };

export function TicketStubSkeleton() {
  return (
    <div
      data-testid="ticket-stub-skeleton"
      aria-hidden="true"
      style={notchMask}
      className="flex h-40 rounded-md bg-surface-muted motion-safe:animate-pulse"
    >
      <div className="flex flex-1 flex-col gap-3 p-5">
        <div className="h-5 w-20 rounded-full bg-border" />
        <div className="h-6 w-2/3 rounded bg-border" />
        <div className="h-4 w-1/2 rounded bg-border" />
      </div>
      <div className="flex w-44 flex-col gap-3 border-l-2 border-dashed border-secondary p-5">
        <div className="h-4 w-12 rounded bg-border" />
        <div className="h-6 w-20 rounded bg-border" />
      </div>
    </div>
  );
}
