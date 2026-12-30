import type { Theme } from '../tokens/index.ts';
import { THEME_COOKIE } from './model.ts';

export const NAMES = {
  key: THEME_COOKIE,
  switch: 'ui-theme:switch',
  stop: 'ui-theme:stop',
  shown: 'ui-theme',
  ask: 'ui-theme:ask',
  icon: 'data-theme-href',
} as const;

export interface RuntimeConfig {
  readonly names: typeof NAMES;
  readonly attribute: string;
  readonly reduceMotion: string;
  readonly fallback: Theme;
  readonly themes: Readonly<
    Record<string, readonly ['light' | 'dark', string]>
  >;
  readonly fade?:
    | { readonly duration: number; readonly easing: string }
    | undefined;
}

interface ThemeMessage {
  readonly type?: unknown;
  readonly theme?: unknown;
}

interface NativeApp {
  readonly isNativePlatform?: () => boolean;
  readonly nativePromise?: (
    plugin: string,
    method: string,
    options: { readonly style: 'DARK' | 'LIGHT' },
  ) => Promise<unknown>;
}

export function runtime(config: RuntimeConfig): void {
  const { names, attribute, fallback, themes, fade } = config;
  const root = document.documentElement;
  const framed = window.parent !== window;

  const known = (value: unknown): value is Theme =>
    typeof value === 'string' &&
    Object.prototype.hasOwnProperty.call(themes, value);

  const cookies = (): string[] =>
    document.cookie === '' ? [] : document.cookie.split('; ');

  const inCookie = (): string | undefined => {
    const prefix = `${names.key}=`;
    const found = cookies().find((part) => part.startsWith(prefix));
    return found === undefined ? undefined : found.slice(prefix.length);
  };

  const inCookies = /^https?:$/.test(location.protocol);

  const storage = (): Storage | undefined => {
    try {
      return localStorage;
    } catch {
      return undefined;
    }
  };

  const stored = (): string | undefined =>
    inCookies ? inCookie() : (storage()?.getItem(names.key) ?? undefined);

  const kept = (): Theme => {
    const theme = stored();
    return known(theme) ? theme : fallback;
  };

  const sharedDomain = (): string | undefined => {
    const labels = location.hostname.split('.');
    const probe = `${names.key}-domain=1`;
    for (let from = labels.length - 2; from >= 0; from -= 1) {
      const domain = labels.slice(from).join('.');
      document.cookie = `${probe}; Domain=${domain}; Path=/; SameSite=Lax`;
      if (cookies().includes(probe)) {
        document.cookie = `${probe}; Domain=${domain}; Path=/; Max-Age=0`;
        return domain;
      }
    }
    return undefined;
  };

  const keep = (theme: Theme): void => {
    if (!inCookies) return storage()?.setItem(names.key, theme);
    const domain = sharedDomain();
    const scope = domain === undefined ? '' : `; Domain=${domain}`;
    const secure = location.protocol === 'https:' ? '; Secure' : '';
    document.cookie = `${names.key}=${theme}; Path=/; Max-Age=31536000; SameSite=Lax${scope}${secure}`;
  };

  const freezeTransitions = (): (() => void) => {
    const style = document.createElement('style');
    style.textContent = '*,*::before,*::after{transition:none!important}';
    document.head.appendChild(style);
    return () =>
      requestAnimationFrame(() => requestAnimationFrame(() => style.remove()));
  };

  const isNative = (): boolean =>
    (
      window as { readonly Capacitor?: NativeApp }
    ).Capacitor?.isNativePlatform?.() === true;

  const onIOSSafari = (): boolean =>
    !isNative() &&
    typeof CSS !== 'undefined' &&
    CSS.supports?.('-webkit-touch-callout', 'none') === true;

  const isStill = (): boolean => {
    const choice = root.getAttribute(config.reduceMotion);
    return choice === null
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : choice === 'on';
  };

  const crossfade = (change: () => void): void => {
    const isPlain =
      !fade ||
      framed ||
      onIOSSafari() ||
      typeof document.startViewTransition !== 'function' ||
      isStill();
    if (isPlain) return change();
    document.startViewTransition(change).ready.catch(() => undefined);
  };

  const fadeIn = (background: string): void => {
    if (!fade) return;
    const cover = document.createElement('div');
    cover.setAttribute('aria-hidden', 'true');
    cover.setAttribute('data-theme-curtain', '');
    cover.setAttribute('popover', 'manual');
    Object.assign(cover.style, {
      position: 'fixed',
      inset: '0',
      width: '100%',
      height: '100%',
      maxWidth: 'none',
      maxHeight: 'none',
      margin: '0',
      padding: '0',
      border: '0',
      pointerEvents: 'none',
      background,
    });
    document.body.appendChild(cover);
    cover.showPopover?.();
    const done = (): void => {
      cover.remove();
    };
    if (typeof cover.animate !== 'function') return done();
    cover
      .animate([{ opacity: 1 }, { opacity: 0 }], { ...fade, fill: 'forwards' })
      .finished.then(done, done);
  };

  const pointIcons = (theme: Theme): void => {
    for (const link of document.querySelectorAll<HTMLLinkElement>(
      `link[${names.icon}]`,
    ))
      link.href = link.getAttribute(names.icon)!.replace('{theme}', theme);
  };

  const matchBars = (scheme: 'light' | 'dark'): void => {
    const app = (window as { readonly Capacitor?: NativeApp }).Capacitor;
    if (framed || !isNative()) return;
    void app
      ?.nativePromise?.('SystemBars', 'setStyle', {
        style: scheme === 'dark' ? 'DARK' : 'LIGHT',
      })
      .catch(() => undefined);
  };

  const paint = (theme: Theme, switched: boolean): void => {
    const [scheme, background] = themes[theme]!;
    const thaw = switched ? freezeTransitions() : undefined;
    root.setAttribute(attribute, theme);
    root.style.colorScheme = scheme;
    root.style.backgroundColor = background;
    if (document.body !== null)
      document.body.style.backgroundColor = background;
    const metas = [
      ...document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]'),
    ];
    if (metas.length === 0) {
      const meta = document.createElement('meta');
      meta.name = 'theme-color';
      metas.push(document.head.appendChild(meta));
    }
    for (const meta of metas) meta.content = background;
    pointIcons(theme);
    matchBars(scheme);
    if (switched && !framed && document.body !== null && onIOSSafari())
      fadeIn(background);
    thaw?.();
  };

  const frames = (): Window[] =>
    Array.from({ length: window.frames.length }, (_, at) => window.frames[at]!);

  let shown = kept();
  let hosted = false;

  const show = (theme: Theme): void => {
    if (theme === shown) return;
    shown = theme;
    crossfade(() => paint(theme, true));
    for (const frame of frames())
      frame.postMessage({ type: names.shown, theme }, '*');
  };

  const refresh = (): void => {
    if (!hosted) show(kept());
  };

  window.dispatchEvent(new Event(names.stop));
  const stopped = new AbortController();
  const on = { signal: stopped.signal };
  window.addEventListener(names.stop, () => stopped.abort(), on);

  paint(shown, false);
  if (document.readyState === 'loading')
    document.addEventListener('DOMContentLoaded', () => pointIcons(shown), {
      ...on,
      once: true,
    });

  window.addEventListener(
    names.switch,
    (event) => {
      const theme = (event as CustomEvent<unknown>).detail;
      if (!known(theme)) return;
      keep(theme);
      show(theme);
    },
    on,
  );
  window.addEventListener('focus', refresh, on);
  window.addEventListener(
    'storage',
    (event) => {
      if (event.key === names.key) refresh();
    },
    on,
  );
  document.addEventListener('visibilitychange', refresh, on);
  window.cookieStore?.addEventListener(
    'change',
    (event) => {
      const changed = [...event.changed, ...event.deleted];
      if (changed.some((cookie) => cookie.name === names.key)) refresh();
    },
    on,
  );
  window.addEventListener(
    'message',
    (event: MessageEvent<ThemeMessage | null>) => {
      const message = event.data;
      if (typeof message !== 'object' || message === null) return;
      if (
        message.type === names.shown &&
        framed &&
        event.source === window.parent &&
        known(message.theme)
      ) {
        hosted = true;
        show(message.theme);
      } else if (
        message.type === names.ask &&
        frames().some((frame) => frame === event.source)
      ) {
        (event.source as Window).postMessage(
          { type: names.shown, theme: shown },
          '*',
        );
      }
    },
    on,
  );
  if (framed) window.parent.postMessage({ type: names.ask }, '*');
}
