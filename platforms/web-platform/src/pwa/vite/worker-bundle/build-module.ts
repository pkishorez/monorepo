import type { Plugin } from 'vite';
import { VIRTUAL_BUILD_MODULE_ID } from '../../contract/build/index.js';
import type { WorkerBuildInfo } from '../../contract/config/index.js';
import { DEFAULT_ENTRY_ID, defaultEntrySource } from './entry.js';

const resolved = (id: string) => `\0${id}`;

/**
 * Serves the worker bundle's virtual modules: `virtual:web-platform/pwa/build`
 * with the WorkerBuildInfo inlined, and the built-in entry with `plugins`.
 */
export const buildModulePlugin = (
  info: WorkerBuildInfo,
  plugins: ReadonlyArray<string>,
): Plugin => ({
  name: '@kestack/web-platform:pwa-worker-build-module',
  enforce: 'pre',
  resolveId(id) {
    if (id === VIRTUAL_BUILD_MODULE_ID || id === DEFAULT_ENTRY_ID) {
      return resolved(id);
    }
    return undefined;
  },
  load(id) {
    if (id === resolved(VIRTUAL_BUILD_MODULE_ID)) {
      return `export default ${JSON.stringify(info)};\n`;
    }
    if (id === resolved(DEFAULT_ENTRY_ID)) return defaultEntrySource(plugins);
    return undefined;
  },
});
