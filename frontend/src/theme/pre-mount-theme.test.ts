import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createElement } from 'react';
import indexHtml from '../../index.html?raw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ThemeToggle } from './ThemeToggle';

function runPreMountThemeScript() {
  const document = new DOMParser().parseFromString(indexHtml, 'text/html');
  const inlineScript = [...document.querySelectorAll('script:not([src])')].map((script) => script.textContent).join('\n');
  new Function(inlineScript)();
}

function stubSystemPreference(theme: 'light' | 'dark') {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query === '(prefers-color-scheme: dark)' && theme === 'dark',
  }));
}

beforeEach(() => {
  document.documentElement.className = '';
  document.documentElement.style.colorScheme = '';
  localStorage.clear();
  vi.unstubAllGlobals();
});

describe('pre-mount theme script in index.html', () => {
  it('follows the system preference on the first visit', () => {
    stubSystemPreference('dark');

    runPreMountThemeScript();

    expect(document.documentElement).toHaveClass('dark');
    expect(document.documentElement.style.colorScheme).toBe('dark');
  });

  it('stays light on the first visit when the system prefers light', () => {
    stubSystemPreference('light');

    runPreMountThemeScript();

    expect(document.documentElement).not.toHaveClass('dark');
    expect(document.documentElement.style.colorScheme).toBe('light');
  });

  it('keeps the theme chosen with the toggle across a reload, over the system preference', async () => {
    stubSystemPreference('dark');
    runPreMountThemeScript();
    const user = userEvent.setup();
    render(createElement(ThemeToggle));

    await user.click(screen.getByRole('button', { name: 'Switch to light theme' }));
    expect(document.documentElement.style.colorScheme).toBe('light');
    document.documentElement.className = '';
    document.documentElement.style.colorScheme = '';
    runPreMountThemeScript();

    expect(document.documentElement).not.toHaveClass('dark');
    expect(document.documentElement.style.colorScheme).toBe('light');
  });
});
