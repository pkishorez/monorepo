import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { THEME_DEFINITIONS } from '../../tokens/index.ts';
import { themeScript } from '../script.ts';

const background = (name: string) =>
  THEME_DEFINITIONS.find((entry) => entry.name === name)!.values.background;

type Page = Window & typeof globalThis;

const run = (target: Page, source: string) => target.eval(source);

const shown = (target: Page = window) =>
  target.document.documentElement.getAttribute('data-ui-theme');

const switchTo = (theme: string, target: Page = window) =>
  target.dispatchEvent(
    new target.CustomEvent('ui-theme:switch', { detail: theme }),
  );

const clearCookies = () => {
  for (const part of document.cookie.split(';')) {
    const name = part.split('=')[0]?.trim();
    if (name) document.cookie = `${name}=; Max-Age=0; Path=/`;
  }
};

beforeEach(() => {
  clearCookies();
  const html = document.documentElement;
  html.removeAttribute('data-ui-theme');
  html.removeAttribute('style');
  document.body.removeAttribute('style');
  document.head.innerHTML = '';
  document.body.innerHTML = '';
});

afterEach(() => {
  window.dispatchEvent(new Event('ui-theme:stop'));
  vi.restoreAllMocks();
});

describe('before the first paint', () => {
  it('puts the kept theme on <html>, with its scheme and background', () => {
    document.cookie = 'kui-theme=paper; Path=/';
    run(window, themeScript({ defaultTheme: 'dark' }));
    expect(shown()).toBe('paper');
    expect(document.documentElement.style.colorScheme).toBe('light');
    expect(
      document.querySelector<HTMLMetaElement>('meta[name="theme-color"]')
        ?.content,
    ).toBe(background('paper'));
  });

  it('falls back when nothing is kept, or what is kept is no theme', () => {
    run(window, themeScript({ defaultTheme: 'dark' }));
    expect(shown()).toBe('dark');
    document.cookie = 'kui-theme=forest; Path=/';
    run(window, themeScript());
    expect(shown()).toBe('light');
  });

  it("points each icon link at the theme's own file, and again on a switch", () => {
    document.cookie = 'kui-theme=paper; Path=/';
    document.head.innerHTML =
      '<link rel="icon" href="/favicon.svg" data-theme-href="/favicon-{theme}.svg"><link rel="apple-touch-icon" href="/apple-touch-icon.png">';
    run(window, themeScript());
    const [themed, plain] = document.querySelectorAll('link');
    expect(themed!.getAttribute('href')).toBe('/favicon-paper.svg');
    switchTo('dark');
    expect(themed!.getAttribute('href')).toBe('/favicon-dark.svg');
    expect(plain!.getAttribute('href')).toBe('/apple-touch-icon.png');
  });

  it('reads the cookie, which every app on the site shares', () => {
    document.cookie = 'kui-theme=paper; Path=/';
    run(window, themeScript());
    expect(shown()).toBe('paper');
  });

  it('in a phone app, keeps the clock and battery readable on the theme', () => {
    const nativePromise = vi.fn(async () => undefined);
    Object.assign(window, {
      Capacitor: { isNativePlatform: () => true, nativePromise },
    });
    run(window, themeScript({ defaultTheme: 'dark' }));
    expect(nativePromise).toHaveBeenLastCalledWith('SystemBars', 'setStyle', {
      style: 'DARK',
    });
    switchTo('paper');
    expect(nativePromise).toHaveBeenLastCalledWith('SystemBars', 'setStyle', {
      style: 'LIGHT',
    });
    Reflect.deleteProperty(window, 'Capacitor');
  });

  it('never breaks the page, whatever it finds', () => {
    document.cookie = 'kui-theme=sepia; Path=/';
    expect(() =>
      run(window, themeScript({ defaultTheme: 'dark' })),
    ).not.toThrow();
    expect(shown()).toBe('dark');
    vi.restoreAllMocks();
  });
});

describe('a switch', () => {
  it('shows the theme and keeps it in the cookie', () => {
    run(window, themeScript());
    switchTo('dark');
    expect(shown()).toBe('dark');
    expect(document.cookie).toContain('kui-theme=dark');
  });

  it('fades the page as one where the browser can, and still ends on the theme', () => {
    const fade = vi.fn((change: () => void) => {
      change();
      return { ready: Promise.resolve() };
    });
    Object.assign(document, { startViewTransition: fade });
    run(window, themeScript());
    expect(fade).not.toHaveBeenCalled();
    switchTo('dark');
    expect(fade).toHaveBeenCalledOnce();
    expect(shown()).toBe('dark');
    Reflect.deleteProperty(document, 'startViewTransition');
  });

  it('switches at once, with nothing over the page, for a page that draws the change itself', () => {
    const fade = vi.fn();
    Object.assign(document, { startViewTransition: fade });
    vi.stubGlobal('CSS', { supports: () => true });
    run(window, themeScript({ fades: false }));
    switchTo('dark');
    expect(shown()).toBe('dark');
    expect(fade).not.toHaveBeenCalled();
    expect(document.querySelector('[data-theme-curtain]')).toBeNull();
    vi.unstubAllGlobals();
    Reflect.deleteProperty(document, 'startViewTransition');
  });

  it('ignores a name that is no theme', () => {
    run(window, themeScript());
    switchTo('sepia');
    expect(shown()).toBe('light');
  });

  it('is handled once, by the latest runtime on the page', () => {
    run(window, themeScript());
    run(window, themeScript());
    const write = vi.spyOn(document, 'cookie', 'set');
    switchTo('dark');
    const kept = write.mock.calls.filter(([value]) =>
      value.startsWith('kui-theme=dark'),
    );
    expect(kept).toHaveLength(1);
    vi.restoreAllMocks();
  });
});

describe('a pick made elsewhere', () => {
  it('shows when the page is focused again', () => {
    run(window, themeScript());
    document.cookie = 'kui-theme=paper; Path=/';
    window.dispatchEvent(new Event('focus'));
    expect(shown()).toBe('paper');
  });
});

describe('a frame', () => {
  const frame = () => {
    const element = document.createElement('iframe');
    document.body.append(element);
    return element.contentWindow as Page;
  };
  const receive = (target: Page, data: unknown, source: Window | null) =>
    target.dispatchEvent(new target.MessageEvent('message', { data, source }));

  it('asks its parent for the theme as it starts', () => {
    const child = frame();
    const ask = vi.spyOn(child.parent, 'postMessage');
    run(child, themeScript());
    expect(ask).toHaveBeenCalledWith({ type: 'ui-theme:ask' }, '*');
  });

  it('is answered by its parent with the theme it shows', () => {
    document.cookie = 'kui-theme=dark; Path=/';
    run(window, themeScript());
    const child = frame();
    const answer = vi.spyOn(child, 'postMessage');
    receive(window, { type: 'ui-theme:ask' }, child);
    expect(answer).toHaveBeenCalledWith(
      { type: 'ui-theme', theme: 'dark' },
      '*',
    );
  });

  it('is told of every switch its parent makes', () => {
    run(window, themeScript());
    const child = frame();
    const told = vi.spyOn(child, 'postMessage');
    switchTo('paper');
    expect(told).toHaveBeenCalledWith(
      { type: 'ui-theme', theme: 'paper' },
      '*',
    );
  });

  it('shows what its parent says, and keeps to it over its own pick', () => {
    const child = frame();
    run(child, themeScript({ defaultTheme: 'paper' }));
    expect(shown(child)).toBe('paper');
    receive(child, { type: 'ui-theme', theme: 'dark' }, child.parent);
    expect(shown(child)).toBe('dark');
    child.document.cookie = 'kui-theme=light; Path=/';
    child.dispatchEvent(new child.Event('focus'));
    expect(shown(child)).toBe('dark');
  });

  it('follows its parent when it may keep nothing itself, as in a sandbox', () => {
    const child = frame();
    expect(child.location.protocol).toBe('about:');
    Object.defineProperty(child, 'localStorage', {
      get: () => {
        throw new Error('The document is sandboxed');
      },
    });
    run(child, themeScript({ defaultTheme: 'dark' }));
    expect(shown(child)).toBe('dark');
    receive(child, { type: 'ui-theme', theme: 'paper' }, child.parent);
    expect(shown(child)).toBe('paper');
  });

  it('takes a theme only from its own parent', () => {
    const child = frame();
    run(child, themeScript());
    receive(child, { type: 'ui-theme', theme: 'paper' }, null);
    receive(child, { type: 'ui-theme', theme: 'paper' }, child);
    expect(shown(child)).toBe('light');
  });
});
