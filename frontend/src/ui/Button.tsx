import type { ButtonHTMLAttributes } from 'react';

type ButtonVariant = 'primary' | 'outline' | 'destructive';

const BASE_CLASSES =
  'h-11 whitespace-nowrap rounded-full font-medium transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus';

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-primary px-6 text-on-primary hover:bg-primary-hover disabled:cursor-not-allowed disabled:bg-surface-muted disabled:text-text-muted',
  outline: 'border border-current px-5 hover:bg-surface',
  destructive: 'border border-error px-5 text-error hover:bg-error-bg disabled:cursor-not-allowed disabled:opacity-60',
};

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: ButtonVariant };

export function Button({ variant = 'primary', className = '', ...buttonProps }: ButtonProps) {
  return <button className={`${BASE_CLASSES} ${VARIANT_CLASSES[variant]} ${className}`} {...buttonProps} />;
}
