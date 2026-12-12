import { Schema } from 'effect';

/** The shell around the page: a browser, or one of the native shells. */
export const Shell = Schema.Literals(['web', 'ios', 'android', 'desktop']);
export type Shell = typeof Shell.Type;

/** The operating system under the page, `other` when it cannot tell, as on a server. */
export const Os = Schema.Literals([
  'macos',
  'windows',
  'linux',
  'ios',
  'android',
  'chromeos',
  'other',
]);
export type Os = typeof Os.Type;

/** Where the page runs: `{ shell: 'web', os: 'macos' }` is a browser on a Mac. */
export const Platform = Schema.Struct({ shell: Shell, os: Os });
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
    readonly userAgentData?: { readonly platform?: string };
  };
}

const isOs = Schema.is(Os);

const hasTouchScreen = (navigator: NonNullable<Announced['navigator']>) =>
  (navigator.maxTouchPoints ?? 0) > 1;

const browserOs = (navigator: Announced['navigator']): Os => {
  if (navigator === undefined) return 'other';
  const hint = navigator.userAgentData?.platform?.toLowerCase() ?? '';
  const agent = navigator.userAgent?.toLowerCase() ?? '';
  const said = `${hint} ${agent}`;
  if (/android/.test(said)) return 'android';
  if (/iphone|ipad|ipod/.test(said)) return 'ios';
  if (/cros|chrome os/.test(said)) return 'chromeos';
  if (/mac/.test(said)) return hasTouchScreen(navigator) ? 'ios' : 'macos';
  if (/win/.test(said)) return 'windows';
  if (/linux/.test(said)) return 'linux';
  return 'other';
};

/** Where this page runs. */
export const platform = (): Platform => {
  const page = globalThis as Announced;
  const desktop = page.kestackShell;
  if (desktop?.platform === 'desktop')
    return { shell: 'desktop', os: isOs(desktop.os) ? desktop.os : 'other' };
  if (page.androidBridge !== undefined)
    return { shell: 'android', os: 'android' };
  if (page.webkit?.messageHandlers?.bridge !== undefined)
    return { shell: 'ios', os: 'ios' };
  return { shell: 'web', os: browserOs(page.navigator) };
};
