import { CircleX } from 'lucide-react';
import { useId, type InputHTMLAttributes, type ReactNode } from 'react';

type TextFieldProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  trailingControl?: ReactNode;
  error?: string;
};

export function TextField({ label, trailingControl, error, className = '', ...inputProps }: TextFieldProps) {
  const inputId = useId();
  const errorId = `${inputId}-error`;
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={inputId} className="text-sm font-medium text-text">
        {label}
      </label>
      <div className="relative">
        <input
          id={inputId}
          aria-describedby={error ? errorId : undefined}
          aria-invalid={error ? true : undefined}
          className={`h-11 w-full rounded-lg border border-border-strong bg-surface px-3 aria-invalid:border-error text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus ${className}`}
          {...inputProps}
        />
        {trailingControl && <div className="absolute inset-y-0 right-0 flex items-center">{trailingControl}</div>}
      </div>
      {error && (
        <p id={errorId} className="flex items-center gap-1 text-sm text-error">
          <CircleX aria-hidden="true" size={16} className="shrink-0" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}
