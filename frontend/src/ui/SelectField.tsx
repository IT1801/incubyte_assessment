import { CircleX } from 'lucide-react';
import { useId, type ReactNode, type SelectHTMLAttributes } from 'react';

type SelectFieldProps = SelectHTMLAttributes<HTMLSelectElement> & {
  label: string;
  error?: string;
  children: ReactNode;
};

export function SelectField({ label, error, children, ...selectProps }: SelectFieldProps) {
  const selectId = useId();
  const errorId = `${selectId}-error`;
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={selectId} className="text-sm font-medium text-text">
        {label}
      </label>
      <select
        id={selectId}
        aria-describedby={error ? errorId : undefined}
        aria-invalid={error ? true : undefined}
        className="h-11 w-full rounded-lg border border-border-strong bg-surface px-3 text-text aria-invalid:border-error focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        {...selectProps}
      >
        {children}
      </select>
      {error && (
        <p id={errorId} className="flex items-center gap-1 text-sm text-error">
          <CircleX aria-hidden="true" size={16} className="shrink-0" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}
