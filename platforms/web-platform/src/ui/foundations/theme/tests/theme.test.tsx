// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { THEME_DEFINITIONS } from '../../tokens/index.ts';
import { themeFromCookies } from '../storage.ts';
import { applyTheme, schemeOf, themeScript } from '../document.ts';
import { createTheme } from '../theme.ts';
import type { ThemeState } from '../theme.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

/*
 * The theme an app shows: read from its cookie, put on `<html>` by the
 * script in the head before the first paint and again on every switch,
 * and shared with every other theme on the page.
 */

const background = (name: string) =>
  THEME_DEFINITIONS.find((entry) => entry.name === name)!.values.background;

const clearCookies = () => {
  for (const part of document.cookie.split(';')) {
    const name = part.split('=')[0]?.trim();
    if (name) document.cookie = `${name}=; Max-Age=0; Path=/`;
  }
};

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  clearCookies();
  localStorage.clear();
  const html = document.documentElement;
  html.removeAttribute('data-ui-theme');
  html.removeAttribute('style');
  document.body.removeAttribute('style');
  document.head.innerHTML = '';
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

describe('the cookie', () => {
  it('finds the theme among other cookies', () => {
    expect(
      themeFromCookies(
        'session=1; ui-theme=midnight; x=2',
        'ui-theme',
        'light',
      ),
    ).toBe('midnight');
  });

  it('falls back when the cookie is missing or holds no theme', () => {
    expect(themeFromCookies(undefined, 'ui-theme', 'dark')).toBe('dark');
    expect(themeFromCookies('ui-theme=system', 'ui-theme', 'paper')).toBe(
      'paper',
    );
  });
});

describe('a theme on <html>', () => {
  it('sets its name, its scheme and its background together', () => {
    applyTheme('forest');
    const html = document.documentElement;
    expect(html.getAttribute('data-ui-theme')).toBe('forest');
    expect(html.style.colorScheme).toBe('dark');
    expect(html.style.backgroundColor).not.toBe('');
    const meta = document.querySelector<HTMLMetaElement>(
      'meta[name="theme-color"]',
    );
    expect(meta?.content).toBe(background('forest'));
  });

  it('knows each theme as light or dark', () => {
    expect(schemeOf('light')).toBe('light');
    expect(schemeOf('paper')).toBe('light');
    expect(schemeOf('midnight')).toBe('dark');
  });
});

describe('a switch on iOS Safari', () => {
  // iOS Safari is the browser that knows `-webkit-touch-callout`.
  const onIOS = (ios: boolean) => {
    vi.stubGlobal('CSS', {
      supports: (property: string) =>
        ios && property === '-webkit-touch-callout',
    });
    const animate = vi.fn(() => ({ finished: new Promise(() => {}) }));
    Object.assign(HTMLElement.prototype, { animate });
    return animate;
  };
  const curtain = () =>
    document.querySelector<HTMLElement>('[data-theme-curtain]');

  afterEach(() => {
    vi.unstubAllGlobals();
    curtain()?.remove();
    delete (HTMLElement.prototype as { animate?: unknown }).animate;
  });

  it('fades the new theme in from its own background, so Safari colors its status bar again', () => {
    const animate = onIOS(true);
    applyTheme('dark', true);
    expect(curtain()).not.toBeNull();
    expect(curtain()?.getAttribute('aria-hidden')).toBe('true');
    expect(curtain()?.style.background).toBe(background('dark'));
    expect(curtain()?.style.position).toBe('fixed');
    expect(animate).toHaveBeenCalledOnce();
  });

  it('draws nothing when the page first takes its theme', () => {
    onIOS(true);
    applyTheme('dark');
    expect(curtain()).toBeNull();
  });

  it('draws nothing in other browsers, where the switch stays instant', () => {
    onIOS(false);
    applyTheme('dark', true);
    expect(curtain()).toBeNull();
  });
});

describe('the script in the head', () => {
  const run = (source: string) => new Function(source)();

  it('puts the kept theme on <html> before anything renders', () => {
    document.cookie = 'ui-theme=paper; Path=/';
    run(themeScript('ui-theme', 'dark'));
    expect(document.documentElement.getAttribute('data-ui-theme')).toBe(
      'paper',
    );
    expect(document.documentElement.style.colorScheme).toBe('light');
  });

  it('falls back when nothing is kept, or what is kept is no theme', () => {
    run(themeScript('ui-theme', 'midnight'));
    expect(document.documentElement.getAttribute('data-ui-theme')).toBe(
      'midnight',
    );
    document.cookie = 'ui-theme=sepia; Path=/';
    run(themeScript('ui-theme', 'light'));
    expect(document.documentElement.getAttribute('data-ui-theme')).toBe(
      'light',
    );
  });

  it('reads local storage when there is no cookie, as in a Capacitor app', () => {
    localStorage.setItem('ui-theme', 'forest');
    run(themeScript('ui-theme', 'light'));
    expect(document.documentElement.getAttribute('data-ui-theme')).toBe(
      'forest',
    );
  });

  it('prefers the cookie, which other apps on the domain share', () => {
    localStorage.setItem('ui-theme', 'forest');
    document.cookie = 'ui-theme=paper; Path=/';
    run(themeScript('ui-theme', 'light'));
    expect(document.documentElement.getAttribute('data-ui-theme')).toBe(
      'paper',
    );
  });

  it('is drawn by Script, with the fallback as the theme color', () => {
    const { Script } = createTheme({ defaultTheme: 'dark' });
    const html = renderToStaticMarkup(<Script />);
    expect(html).toContain('<meta name="theme-color"');
    expect(html).toContain('<script>');
  });
});

describe('useTheme', () => {
  const run = (source: string) => new Function(source)();
  const watch = (theme: ReturnType<typeof createTheme>) => {
    const seen: { current?: ThemeState } = {};
    function Probe() {
      seen.current = theme.useTheme();
      return null;
    }
    act(() => root.render(<Probe />));
    return seen;
  };

  it('reads the kept theme', () => {
    document.cookie = 'docs-theme=midnight; Path=/';
    const seen = watch(createTheme({ cookie: 'docs-theme' }));
    expect(seen.current?.theme).toBe('midnight');
    expect(seen.current?.scheme).toBe('dark');
  });

  it('switches, keeps the pick, and puts it on <html>', () => {
    const seen = watch(createTheme({ defaultTheme: 'light' }));
    expect(seen.current?.theme).toBe('light');
    act(() => seen.current?.setTheme('paper'));
    expect(seen.current?.theme).toBe('paper');
    expect(document.cookie).toContain('ui-theme=paper');
    expect(document.documentElement.getAttribute('data-ui-theme')).toBe(
      'paper',
    );
  });

  it('keeps the pick where the web view drops cookies, as in a Capacitor app', () => {
    const cookie = Object.getOwnPropertyDescriptor(
      Document.prototype,
      'cookie',
    )!;
    Object.defineProperty(document, 'cookie', {
      configurable: true,
      get: () => '',
      set: () => {},
    });
    try {
      const seen = watch(createTheme({ defaultTheme: 'dark' }));
      act(() => seen.current?.setTheme('light'));
      expect(seen.current?.theme).toBe('light');
      act(() => window.dispatchEvent(new Event('focus')));
      expect(seen.current?.theme).toBe('light');
      expect(localStorage.getItem('ui-theme')).toBe('light');
      run(themeScript('ui-theme', 'dark'));
      expect(document.documentElement.getAttribute('data-ui-theme')).toBe(
        'light',
      );
    } finally {
      Object.defineProperty(document, 'cookie', cookie);
      delete (document as { cookie?: string }).cookie;
    }
  });

  it('follows a switch made by another theme on the page', () => {
    const one = createTheme();
    const other = createTheme();
    const seen = watch(one);
    const mirror: { current?: ThemeState } = {};
    function Other() {
      mirror.current = other.useTheme();
      return null;
    }
    const second = document.createElement('div');
    document.body.append(second);
    const secondRoot = createRoot(second);
    act(() => secondRoot.render(<Other />));
    act(() => mirror.current?.setTheme('forest'));
    expect(seen.current?.theme).toBe('forest');
    act(() => secondRoot.unmount());
    second.remove();
  });
});
