import { Armchair } from 'lucide-react';

export function StatusBadge({ seatsLeft }: { seatsLeft: number }) {
  return (
    <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-info-bg px-3 py-1 text-xs font-semibold tracking-wide text-info uppercase">
      <Armchair size={14} aria-hidden="true" />
      {seatsLeft} seats left
    </span>
  );
}
