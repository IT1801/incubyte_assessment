import indexHtml from '../../index.html?raw';
import { beforeEach, describe, expect, it, vi } from 'vitest';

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
  localStorage.clear();
  vi.unstubAllGlobals();
});

describe('pre-mount theme script in index.html', () => {
  it('follows the system preference on the first visit', () => {
    stubSystemPreference('dark');

    runPreMountThemeScript();

    expect(document.documentElement).toHaveClass('dark');
  });
});
