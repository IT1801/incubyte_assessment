import { Moon } from 'lucide-react';

export function ThemeToggle() {
  return (
    <button
      type="button"
      aria-label="Switch to dark theme"
      className="flex size-11 items-center justify-center rounded-full text-text hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
    >
      <Moon aria-hidden="true" size={20} />
    </button>
  );
}
