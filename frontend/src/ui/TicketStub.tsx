import type { CSSProperties, ReactNode } from 'react';
import { TICKET_STUB_NOTCH_MASK } from './ticket-stub-notches';

const notchMaskVariable = { '--ticket-stub-notches': TICKET_STUB_NOTCH_MASK } as CSSProperties;

type TicketStubProps = {
  labelledBy: string;
  main: ReactNode;
  stub?: ReactNode;
};

export function TicketStub({ labelledBy, main, stub }: TicketStubProps) {
  return (
    <article
      aria-labelledby={labelledBy}
      style={notchMaskVariable}
      className="flex flex-col rounded-md bg-surface md:flex-row md:[mask:var(--ticket-stub-notches)]"
    >
      <div className="flex flex-1 flex-col gap-3 p-5">{main}</div>
      <div className="flex flex-col gap-3 border-t-2 border-dashed border-secondary bg-surface-muted p-5 md:w-44 md:border-t-0 md:border-l-2">
        {stub}
      </div>
    </article>
  );
}
