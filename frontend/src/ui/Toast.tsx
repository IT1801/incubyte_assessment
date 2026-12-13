import { CircleCheck } from 'lucide-react';
import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';

const TOAST_LIFETIME_MS = 5000;

type Toast = { id: number; message: string };

const ToastContext = createContext<((message: string) => void) | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useMemo(() => ({ current: 0 }), []);
  const showToast = useCallback(
    (message: string) => {
      const id = (nextId.current += 1);
      setToasts((current) => [...current, { id, message }]);
      setTimeout(() => setToasts((current) => current.filter((toast) => toast.id !== id)), TOAST_LIFETIME_MS);
    },
    [nextId],
  );
  return (
    <ToastContext.Provider value={showToast}>
      {children}
      <div className="fixed right-4 bottom-4 left-4 z-50 flex flex-col gap-2 md:left-auto md:w-96">
        {toasts.map((toast) => (
          <p
            key={toast.id}
            role="status"
            className="flex items-center gap-2 rounded-lg border border-success bg-success-bg px-4 py-3 text-success shadow-lg"
          >
            <CircleCheck aria-hidden="true" size={20} className="shrink-0" />
            {toast.message}
          </p>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): (message: string) => void {
  const showToast = useContext(ToastContext);
  if (!showToast) throw new Error('useToast must be used inside a ToastProvider');
  return showToast;
}
