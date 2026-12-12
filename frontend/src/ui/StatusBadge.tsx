import type { ReactNode } from 'react';
import { Armchair, Ban } from 'lucide-react';

function Pill({ className, children }: { className: string; children: ReactNode }) {
  return (
    <span
      className={`inline-flex w-fit items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold tracking-wide uppercase ${className}`}
    >
      {children}
    </span>
  );
}

export function SeatsLeftBadge({ seatsLeft }: { seatsLeft: number }) {
  return (
    <Pill className="bg-info-bg text-info">
      <Armchair size={14} aria-hidden="true" />
      {seatsLeft} seats left
    </Pill>
  );
}

export function SoldOutBadge() {
  return (
    <Pill className="bg-error-bg text-error">
      <Ban size={14} aria-hidden="true" />
      Sold out
    </Pill>
  );
}
