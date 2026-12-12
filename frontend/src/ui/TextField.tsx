import { useId, type InputHTMLAttributes, type ReactNode } from 'react';

type TextFieldProps = InputHTMLAttributes<HTMLInputElement> & {
  label: string;
  trailingControl?: ReactNode;
};

export function TextField({ label, trailingControl, className = '', ...inputProps }: TextFieldProps) {
  const inputId = useId();
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={inputId} className="text-sm font-medium text-text">
        {label}
      </label>
      <div className="relative">
        <input
          id={inputId}
          className={`h-11 w-full rounded-lg border border-border-strong bg-surface px-3 text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus ${className}`}
          {...inputProps}
        />
        {trailingControl && <div className="absolute inset-y-0 right-0 flex items-center">{trailingControl}</div>}
      </div>
    </div>
  );
}
