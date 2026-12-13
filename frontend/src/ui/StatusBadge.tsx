import type { ReactNode } from 'react';
import { Armchair, Ban, CircleCheck, CircleX } from 'lucide-react';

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

type BookingStatusBadgeProps = { status: 'confirmed' | 'cancelled'; cancelReason: string | null };

export function BookingStatusBadge({ status, cancelReason }: BookingStatusBadgeProps) {
  if (status === 'confirmed') {
    return (
      <Pill className="bg-success-bg text-success">
        <CircleCheck size={14} aria-hidden="true" />
        Confirmed
      </Pill>
    );
  }
  return (
    <Pill className="bg-surface text-text-muted">
      <CircleX size={14} aria-hidden="true" />
      {cancelReason === 'Event cancelled' ? 'Event cancelled' : 'Cancelled'}
    </Pill>
  );
}
