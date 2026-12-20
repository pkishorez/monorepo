import { Schema } from 'effect';

/** The kind of machine a browser runs on, `other` when it cannot tell, as on a server. */
export const Device = Schema.Literals([
  'iphone',
  'android',
  'mac',
  'windows',
  'linux',
  'chromebook',
  'other',
]);
export type Device = typeof Device.Type;

/** The operating system the desktop app runs on. */
export const DesktopOs = Schema.Literals(['macos', 'windows', 'linux']);
export type DesktopOs = typeof DesktopOs.Type;

/**
 * Where the page runs: one of the app's own shells, an installed PWA, or a browser tab.
 *
 * Match on it with Effect's `Match.valueTags`, which makes every case handled.
 */
export const Platform = Schema.Union([
  Schema.TaggedStruct('IosApp', {}),
  Schema.TaggedStruct('AndroidApp', {}),
  Schema.TaggedStruct('DesktopApp', { os: DesktopOs }),
  Schema.TaggedStruct('Pwa', { device: Device }),
  Schema.TaggedStruct('Browser', { device: Device }),
]);
export type Platform = typeof Platform.Type;

interface Announced {
  readonly kestackShell?: {
    readonly platform?: unknown;
    readonly os?: unknown;
  };
  readonly androidBridge?: unknown;
  readonly webkit?: {
    readonly messageHandlers?: { readonly bridge?: unknown };
  };
  readonly navigator?: {
    readonly userAgent?: string;
    readonly maxTouchPoints?: number;
    readonly standalone?: boolean;
    readonly userAgentData?: { readonly platform?: string };
  };
  readonly matchMedia?: (query: string) => { readonly matches: boolean };
}

const isDesktopOs = Schema.is(DesktopOs);

const hasTouchScreen = (navigator: NonNullable<Announced['navigator']>) =>
  (navigator.maxTouchPoints ?? 0) > 1;

const deviceOf = (navigator: Announced['navigator']): Device => {
  if (navigator === undefined) return 'other';
  const hint = navigator.userAgentData?.platform?.toLowerCase() ?? '';
  const agent = navigator.userAgent?.toLowerCase() ?? '';
  const said = `${hint} ${agent}`;
  if (/android/.test(said)) return 'android';
  if (/iphone|ipad|ipod/.test(said)) return 'iphone';
  if (/cros|chrome os/.test(said)) return 'chromebook';
  if (/mac/.test(said)) return hasTouchScreen(navigator) ? 'iphone' : 'mac';
  if (/win/.test(said)) return 'windows';
  if (/linux/.test(said)) return 'linux';
  return 'other';
};

const isInstalled = (page: Announced) =>
  page.navigator?.standalone === true ||
  page.matchMedia?.('(display-mode: standalone)').matches === true;

/** Where this page runs. */
export const platform = (): Platform => {
  const page = globalThis as Announced;
  const desktop = page.kestackShell;
  if (desktop?.platform === 'desktop')
    return {
      _tag: 'DesktopApp',
      os: isDesktopOs(desktop.os) ? desktop.os : 'linux',
    };
  if (page.androidBridge !== undefined) return { _tag: 'AndroidApp' };
  if (page.webkit?.messageHandlers?.bridge !== undefined)
    return { _tag: 'IosApp' };
  const device = deviceOf(page.navigator);
  return isInstalled(page)
    ? { _tag: 'Pwa', device }
    : { _tag: 'Browser', device };
};
