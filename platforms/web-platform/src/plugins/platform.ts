import { Schema } from 'effect';

/*
 * Where the page runs: its shell, and the operating system under it. One
 * build serves every shell: a shell announces itself to the page before
 * any of the page's scripts run, so the answer is known at once and never
 * changes while the page lives.
 *
 * Shell:
 * - `desktop`  the desktop shell's preload script put `kestackShell` on
 *              the window (see `./desktop.ts`), with its OS.
 * - `ios`      Capacitor's iOS shell put its message handler, `bridge`, on
 *              `webkit.messageHandlers`.
 * - `android`  Capacitor's Android shell put `androidBridge` on the window.
 * - `web`      none of them: a browser, an installed PWA, or a server.
 *
 * OS: the desktop shell says; in a browser the page reads the browser's
 * own report of it. Nothing of Capacitor or Electron is imported to tell.
 */

/** The shell around the page: a browser, or one of the native shells. */
export const Shell = Schema.Literals(['web', 'ios', 'android', 'desktop']);
export type Shell = typeof Shell.Type;

/** The operating system under the page. `other` when it cannot tell, as on a server. */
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

/** The OS a browser reports: its client hint where it has one, else its user agent. */
const browserOs = (navigator: Announced['navigator']): Os => {
  if (navigator === undefined) return 'other';
  const hint = navigator.userAgentData?.platform?.toLowerCase() ?? '';
  const agent = navigator.userAgent?.toLowerCase() ?? '';
  const said = `${hint} ${agent}`;
  if (/android/.test(said)) return 'android';
  if (/iphone|ipad|ipod/.test(said)) return 'ios';
  if (/cros|chrome os/.test(said)) return 'chromeos';
  // iPadOS reports a Mac; a Mac has no touch screen.
  if (/mac/.test(said))
    return (navigator.maxTouchPoints ?? 0) > 1 ? 'ios' : 'macos';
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
