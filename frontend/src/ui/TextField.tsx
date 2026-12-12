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
          className={`h-11 w-full rounded-lg border border-border-strong bg-surface px-3 text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus ${className}`}
          {...inputProps}
        />
        {trailingControl && <div className="absolute inset-y-0 right-0 flex items-center">{trailingControl}</div>}
      </div>
      {error && (
        <p id={errorId} className="text-sm text-error">
          {error}
        </p>
      )}
    </div>
  );
}
