import type { Plugin } from 'vite';
import {
  type BuildId,
  type ResolvedPwaConfig,
  VIRTUAL_CLIENT_MODULE_ID,
} from '../../index.ts';
import { clientBuildInfo } from './info.ts';
import { type BuildVersion, resolveBuildVersion } from './version.ts';

const RESOLVED_ID = `\0${VIRTUAL_CLIENT_MODULE_ID}`;
const PACKAGE = '@kestack/kabuki';

export const clientModulePlugin = (
  config: ResolvedPwaConfig,
  state: { readonly buildId: BuildId | null; builtAt: string | null },
): Plugin => {
  let version: BuildVersion | undefined;
  return {
    name: '@kestack/kabuki:pwa-client-module',
    enforce: 'pre',
    sharedDuringBuild: true,
    configResolved(resolved) {
      version ??= resolveBuildVersion(config, resolved.root);
      state.builtAt = version.builtAt;
    },
    configEnvironment(name, environment) {
      const consumer =
        environment.consumer ?? (name === 'client' ? 'client' : 'server');
      return consumer === 'client'
        ? {
            optimizeDeps: {
              rolldownOptions: { external: [VIRTUAL_CLIENT_MODULE_ID] },
            },
          }
        : { resolve: { noExternal: [PACKAGE] } };
    },
    resolveId(id) {
      return id === VIRTUAL_CLIENT_MODULE_ID ? RESOLVED_ID : undefined;
    },
    load(id) {
      if (id !== RESOLVED_ID) return undefined;
      const { command, consumer, base } = this.environment.config;
      const serving = command === 'serve';
      if (
        !serving &&
        consumer === 'server' &&
        config.enabled &&
        !state.buildId
      ) {
        this.warn(
          'the server environment built before the client environment, so pages carry no Build ID',
        );
      }
      const info = clientBuildInfo(config, {
        serving,
        consumer,
        buildId: state.buildId,
        version: version ?? resolveBuildVersion(config, process.cwd()),
        base,
      });
      return `export default ${JSON.stringify(info)};\nexport const included = true;\n`;
    },
  };
};

/**
 * Serves `virtual:kabuki/pwa/client` for an app that is no PWA, so the
 * Document's PWA parts still import, find `included` false and draw nothing.
 *
 * No worker, no manifest.
 */
export const noPwa = (): Plugin => ({
  name: '@kestack/kabuki:pwa-off',
  enforce: 'pre',
  configEnvironment(name, environment) {
    const consumer =
      environment.consumer ?? (name === 'client' ? 'client' : 'server');
    return consumer === 'client'
      ? {
          optimizeDeps: {
            rolldownOptions: { external: [VIRTUAL_CLIENT_MODULE_ID] },
          },
        }
      : { resolve: { noExternal: [PACKAGE] } };
  },
  resolveId(id) {
    return id === VIRTUAL_CLIENT_MODULE_ID ? RESOLVED_ID : undefined;
  },
  load(id) {
    return id === RESOLVED_ID
      ? 'export default null;\nexport const included = false;\n'
      : undefined;
  },
});
