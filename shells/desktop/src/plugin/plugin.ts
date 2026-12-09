import type { ShellConfig } from '@kestack/web-platform/shell/config';

/*
 * A capability's desktop version: the same plugin contract its Swift and
 * Java versions implement, in TypeScript, run in the desktop shell's main
 * process. The page reaches it through `plugin()` from
 * `@kestack/web-platform/capabilities`, as it reaches a native plugin on
 * iOS and Android:
 *
 * - each method takes the one options object the page passed and answers
 *   with what the contract says, or throws; a thrown value's `code` (such
 *   as `NotFound`) reaches the page with its message;
 * - `emit(event, data)` reaches every page listener on `event`.
 *
 * A capability package exports it as the default of its `./desktop` door,
 * names that door in package.json under `kestack.capability.desktop`, and
 * the desktop shell of every app that depends on it runs it.
 *
 * A version for some operating systems only (a macOS API, say) lists
 * them in `os`. Elsewhere the shell never makes it, so its native code is
 * never loaded, and the page gets the capability's web version, whose
 * `support` says why it cannot work there. Load native code inside
 * `make`, never at the top of the module.
 */

/** The operating systems the desktop shell runs on. */
export type DesktopOs = 'macos' | 'windows' | 'linux';

/** What the desktop shell gives a plugin. */
export interface DesktopContext {
  /** The app's shells, from its `shell.config.ts`. */
  readonly shell: ShellConfig;
  /** A folder of the plugin's own, kept across launches. */
  readonly dataDir: string;
  /** Sends `data` to every listener the page added on `event`. */
  readonly emit: (event: string, data: unknown) => void;
  /**
   * Listens for the URLs the app is opened with on its scheme (the shell's
   * `id`), such as where the system browser's sign-in ends. The function
   * returned stops listening.
   */
  readonly onOpenUrl: (listener: (url: string) => void) => () => void;
  /** Brings the app's window to the front. */
  readonly focus: () => void;
}

/** The contract's methods: everything but the listener methods, which the shell runs for every plugin. */
export type DesktopMethods<P> = {
  readonly [
    K in keyof P as K extends 'addListener' | 'removeAllListeners' ? never : K
  ]: P[K];
};

/** A plugin the desktop shell runs: its name, as the page asks for it, and how it is made. */
export interface DesktopPlugin<P = unknown> {
  readonly name: string;
  /** The operating systems it runs on; every one when absent. */
  readonly os?: ReadonlyArray<DesktopOs>;
  readonly make: (context: DesktopContext) => DesktopMethods<P>;
}

export interface DesktopPluginOptions {
  /** The operating systems it runs on; every one when absent. */
  readonly os?: ReadonlyArray<DesktopOs>;
}

/** A capability's desktop version of the plugin `name`, made once the app is ready. */
export const desktopPlugin = <P>(
  name: string,
  make: (context: DesktopContext) => DesktopMethods<P>,
  options: DesktopPluginOptions = {},
): DesktopPlugin<P> =>
  options.os === undefined ? { name, make } : { name, os: options.os, make };
