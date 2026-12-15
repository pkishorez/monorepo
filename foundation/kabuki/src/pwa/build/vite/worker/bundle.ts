import { type AliasOptions, build, type Plugin, type Rolldown } from 'vite';
import { VIRTUAL_BUILD_MODULE_ID, type WorkerBuildInfo } from '../../index.ts';
import {
  DEFAULT_ENTRY_ID,
  defaultEntrySource,
  killSwitchSource,
  resolveWorkerEntry,
} from './entry.ts';

/**
 * The worker halves of the plugins an app at `root` depends on, each a module
 * whose default export is a `WorkerPlugin`: Web Platform finds its Shell
 * Plugins' here.
 */
export type WorkerHalves = (root: string) => ReadonlyArray<string>;

type WorkerScriptInput =
  | { readonly killSwitch: true }
  | {
      readonly killSwitch: false;
      readonly info: WorkerBuildInfo;
      readonly root: string;
      readonly worker: string | null;
      readonly plugins: ReadonlyArray<string>;
      readonly halves: ReadonlyArray<string>;
      readonly mode: string;
      readonly alias: AliasOptions;
      readonly conditions: ReadonlyArray<string>;
      readonly minify: boolean;
    };

const resolved = (id: string) => `\0${id}`;

const buildModulePlugin = (
  info: WorkerBuildInfo,
  plugins: ReadonlyArray<string>,
): Plugin => ({
  name: '@kestack/kabuki:pwa-worker-build-module',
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

const entryChunkOf = (
  output: Rolldown.RolldownOutput | ReadonlyArray<Rolldown.RolldownOutput>,
): string => {
  const outputs = Array.isArray(output) ? output : [output];
  for (const { output: files } of outputs as Rolldown.RolldownOutput[]) {
    for (const file of files) {
      if (file.type === 'chunk' && file.isEntry) return file.code;
    }
  }
  throw new Error('kabuki/pwa: the worker build produced no entry chunk');
};

export const workerScript = async (
  input: WorkerScriptInput,
): Promise<string> => {
  if (input.killSwitch) return killSwitchSource();
  const plugins = [
    ...input.plugins,
    ...input.halves.filter((specifier) => !input.plugins.includes(specifier)),
  ];
  const output = await build({
    configFile: false,
    root: input.root,
    mode: input.mode,
    logLevel: 'warn',
    publicDir: false,
    resolve: { alias: input.alias, conditions: [...input.conditions] },
    plugins: [buildModulePlugin(input.info, plugins)],
    build: {
      write: false,
      copyPublicDir: false,
      emptyOutDir: false,
      minify: input.minify,
      sourcemap: false,
      modulePreload: false,
      reportCompressedSize: false,
      rolldownOptions: {
        input: resolveWorkerEntry(input.root, input.worker, plugins),
        output: {
          format: 'iife',
          entryFileNames: 'sw.js',
          codeSplitting: false,
        },
      },
    },
  });
  return entryChunkOf(
    output as Rolldown.RolldownOutput | Rolldown.RolldownOutput[],
  );
};
