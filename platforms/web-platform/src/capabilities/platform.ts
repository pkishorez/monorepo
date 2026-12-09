/*
 * Where the page runs. One build serves all four: a shell announces
 * itself to the page before any of the page's scripts run, so the answer
 * is known at once and never changes while the page lives.
 *
 * - `desktop`  the desktop shell's preload script put `kestackShell` on
 *              the window (see `./desktop.ts`).
 * - `ios`      Capacitor's iOS shell put its message handler, `bridge`, on
 *              `webkit.messageHandlers`.
 * - `android`  Capacitor's Android shell put `androidBridge` on the window.
 * - `web`      none of them: a browser, an installed PWA, or a server.
 *
 * Nothing of Capacitor or Electron is imported to tell.
 */

/** Where the page runs: a browser, or one of the shells around the same page. */
export type Platform = 'web' | 'ios' | 'android' | 'desktop';

/** A platform with a native shell around the page. */
export type ShellPlatform = Exclude<Platform, 'web'>;

interface Announced {
  readonly kestackShell?: { readonly platform?: unknown };
  readonly androidBridge?: unknown;
  readonly webkit?: {
    readonly messageHandlers?: { readonly bridge?: unknown };
  };
}

/** Where this page runs. */
export const platform = (): Platform => {
  const page = globalThis as Announced;
  if (page.kestackShell?.platform === 'desktop') return 'desktop';
  if (page.androidBridge !== undefined) return 'android';
  if (page.webkit?.messageHandlers?.bridge !== undefined) return 'ios';
  return 'web';
};
