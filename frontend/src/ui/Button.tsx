import type { ButtonHTMLAttributes } from 'react';

export function Button({ className = '', ...buttonProps }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      className={`h-11 rounded-full bg-primary px-6 font-medium text-on-primary transition-colors duration-150 ease-out hover:bg-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:cursor-not-allowed disabled:bg-surface-muted disabled:text-text-muted ${className}`}
      {...buttonProps}
    />
  );
}
