import {
  appBase,
  atBase,
  BuildId,
  type ClientBuildInfo,
  MANIFEST_URL,
  type ResolvedPwaConfig,
  type WebAppManifest,
} from '../../index.ts';
import type { BuildVersion } from './version.ts';

const DEV_BUILD_ID = BuildId.make('dev');

const appleTouchIconOf = (manifest: WebAppManifest): string | null => {
  const icons = manifest.icons ?? [];
  const exact = icons.find((icon) =>
    (icon.sizes ?? '').split(/\s+/).includes('180x180'),
  );
  const png = icons.find(
    (icon) =>
      (icon.type === 'image/png' || icon.src.endsWith('.png')) &&
      (icon.purpose === undefined || icon.purpose.split(' ').includes('any')),
  );
  return (exact ?? png)?.src ?? null;
};

export const clientBuildInfo = (
  config: ResolvedPwaConfig,
  context: {
    readonly serving: boolean;
    readonly consumer: 'client' | 'server';
    readonly buildId: BuildId | null;
    readonly version: BuildVersion;
    readonly base?: string;
  },
): ClientBuildInfo => {
  const base = context.base ?? '/';
  const active = config.enabled && (!context.serving || config.dev);
  const serverBuildId = context.serving ? DEV_BUILD_ID : context.buildId;
  const server = context.consumer === 'server';
  return {
    enabled: active,
    swUrl: atBase(base, config.swUrl),
    scope: appBase(base),
    update: config.update,
    buildId: server && active ? serverBuildId : null,
    builtAt: server ? context.version.builtAt : null,
    commit: server ? context.version.commit : null,
    name: config.manifest.name,
    title: config.manifest.short_name || config.manifest.name,
    splash: config.splash,
    manifestUrl: atBase(base, MANIFEST_URL),
    appleTouchIconUrl: appleTouchIconOf(config.manifest),
  };
};
