import type { CSSProperties } from 'react';

const PERFORATION_X = 'calc(100% - 11rem)';
const NOTCH = `circle 10px at ${PERFORATION_X}`;
const notchMask: CSSProperties = {
  mask: `radial-gradient(${NOTCH} 0, transparent 98%, #000) top / 100% 51% no-repeat, radial-gradient(${NOTCH} 100%, transparent 98%, #000) bottom / 100% 51% no-repeat`,
};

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
