import { Capacitor, registerPlugin } from '@capacitor/core';
import { desktopBridge, desktopPlugin } from './desktop.ts';

/** A plugin's versions that live in the page: today only the web's, loaded on first use. */
export interface PluginVersions<P> {
  readonly web: () => Promise<P>;
}

const made = new Map<string, unknown>();

/** The plugin `name` for where this page runs, in the shape of its contract `P`. */
export const plugin = <P extends object>(
  name: string,
  versions: PluginVersions<P>,
): P => {
  const known = made.get(name);
  if (known !== undefined) return known as P;
  const desktop = desktopBridge();
  const chosen =
    desktop !== undefined && desktop.plugins.includes(name)
      ? desktopPlugin<P>(desktop, name)
      : registerPlugin<P>(name, { web: versions.web });
  made.set(name, chosen);
  return chosen;
};

/**
 * Whether the shell around the page runs its own version of the plugin `name`.
 *
 * The desktop shell's main process, or native code in the iOS or Android
 * app. False in a browser, and in an app built without it.
 */
export const hasNativeVersion = (name: string): boolean => {
  const desktop = desktopBridge();
  if (desktop !== undefined) return desktop.plugins.includes(name);
  return Capacitor.isNativePlatform() && Capacitor.isPluginAvailable(name);
};
