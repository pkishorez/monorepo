import type { PluginPackageInfo } from '@kestack/web-platform/plugins/node';
import type { MobileAppConfig } from '../../config/index.ts';

export const WEB_DIR = '.shell/mobile';

export const OWN_HOSTNAME = 'kestack-page.invalid';

const KEYBOARD = { Keyboard: { resize: 'none', resizeOnFullScreen: true } };

export const carried = (
  plugins: ReadonlyArray<PluginPackageInfo>,
): Readonly<Record<string, string>> =>
  Object.fromEntries(
    plugins
      .filter((plugin) => plugin.hasCapacitorNative)
      .map((plugin) => [plugin.name, plugin.version]),
  );

export const capacitorConfig = (
  shell: MobileAppConfig,
  url: string,
  plugins: Readonly<Record<string, string>> = {},
) => {
  const hosts = shell.mobile.allowNavigation ?? [];
  return {
    appId: shell.id,
    appName: shell.name,
    webDir: WEB_DIR,
    server: {
      hostname: OWN_HOSTNAME,
      ...(hosts.length > 0 ? { allowNavigation: hosts } : {}),
    },
    plugins: { ...KEYBOARD, Kestack: { url, plugins } },
  };
};
