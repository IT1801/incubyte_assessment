import type { ReactNode } from 'react';
import { CircleAlert } from 'lucide-react';

export function Alert({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="flex items-center gap-2 rounded-xl bg-error-bg p-3 text-sm text-error">
      <CircleAlert aria-hidden="true" size={20} className="shrink-0" />
      <span>{children}</span>
    </p>
  );
}
