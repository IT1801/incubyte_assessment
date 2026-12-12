import { Moon, Sun } from 'lucide-react';
import { useState } from 'react';
import { applyTheme, currentTheme, saveTheme, type Theme } from './theme';

export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>(currentTheme);
  const nextTheme: Theme = theme === 'dark' ? 'light' : 'dark';
  const Icon = nextTheme === 'dark' ? Moon : Sun;

  function switchTheme() {
    applyTheme(nextTheme);
    saveTheme(nextTheme);
    setTheme(nextTheme);
  }

  return (
    <button
      type="button"
      aria-label={`Switch to ${nextTheme} theme`}
      onClick={switchTheme}
      className="flex size-11 items-center justify-center rounded-full text-text hover:bg-surface-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
    >
      <Icon aria-hidden="true" size={20} />
    </button>
  );
}
