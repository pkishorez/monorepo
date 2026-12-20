import { Capacitor, registerPlugin } from '@capacitor/core';
import { Option } from 'effect';
import { desktopBridge, desktopPlugin } from './desktop.ts';

const made = new Map<string, unknown>();

/**
 * The shell's own half of the plugin `name`, in the shape of its contract `P`.
 *
 * The desktop shell's main process, or native code in the iOS or Android
 * app; made once. None in a browser, and in an app built without it, so a
 * plugin's service answers `Unavailable` there, or does the work itself.
 */
export const nativePlugin = <P extends object>(
  name: string,
): Option.Option<P> => {
  const known = made.get(name);
  if (known !== undefined) return Option.some(known as P);
  const desktop = desktopBridge();
  const chosen =
    desktop !== undefined
      ? desktop.plugins.includes(name)
        ? desktopPlugin<P>(desktop, name)
        : undefined
      : Capacitor.isNativePlatform() && Capacitor.isPluginAvailable(name)
        ? registerPlugin<P>(name)
        : undefined;
  if (chosen === undefined) return Option.none();
  made.set(name, chosen);
  return Option.some(chosen);
};
