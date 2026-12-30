import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { themeScript } from '../script.ts';

declare const jsdom: { reconfigure(options: { url: string }): void };

const kept = new Map<string, string>();

beforeAll(() => {
  jsdom.reconfigure({ url: 'capacitor://localhost/' });
  Object.defineProperty(window, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key: string) => kept.get(key) ?? null,
      setItem: (key: string, value: string) => kept.set(key, value),
    },
  });
});

const shown = () => document.documentElement.getAttribute('data-ui-theme');

afterEach(() => {
  window.dispatchEvent(new Event('ui-theme:stop'));
  kept.clear();
});

describe('a page that is no website, such as a phone app', () => {
  it('keeps a switch in local storage, never in a cookie', () => {
    window.eval(themeScript({ defaultTheme: 'dark' }));
    window.dispatchEvent(
      new CustomEvent('ui-theme:switch', { detail: 'paper' }),
    );
    expect(kept.get('kui-theme')).toBe('paper');
    expect(document.cookie).not.toContain('kui-theme');
  });

  it('still shows the pick when the page is shown again', () => {
    window.eval(themeScript({ defaultTheme: 'dark' }));
    window.dispatchEvent(
      new CustomEvent('ui-theme:switch', { detail: 'paper' }),
    );
    document.dispatchEvent(new Event('visibilitychange'));
    window.dispatchEvent(new Event('focus'));
    expect(shown()).toBe('paper');
  });

  it('starts on the kept pick', () => {
    kept.set('kui-theme', 'paper');
    window.eval(themeScript({ defaultTheme: 'dark' }));
    expect(shown()).toBe('paper');
  });

  it('follows a pick made in another page of the app', () => {
    window.eval(themeScript({ defaultTheme: 'dark' }));
    kept.set('kui-theme', 'light');
    window.dispatchEvent(new StorageEvent('storage', { key: 'kui-theme' }));
    expect(shown()).toBe('light');
  });
});

describe('a page made by a tool that runs on tsx, such as DevTools', () => {
  it('starts on its theme', () => {
    const script = execFileSync(
      process.execPath,
      [
        '--conditions=@kestack/source',
        '--import=tsx',
        '--input-type=module',
        '--eval',
        `const { themeScript } = await import('./script.ts');
        process.stdout.write(themeScript({ defaultTheme: 'dark' }));`,
      ],
      { cwd: join(import.meta.dirname, '..'), encoding: 'utf8' },
    );
    document.documentElement.removeAttribute('data-ui-theme');
    window.eval(script);
    expect(shown()).toBe('dark');
  });
});
