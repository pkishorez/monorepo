import { type AliasOptions, build, type Rolldown } from 'vite';
import type { WorkerBuildInfo } from '../../contract/config/index.js';
import { capabilityHalves } from '../../../capabilities/node/index.ts';
import { buildModulePlugin } from './build-module.js';
import { resolveWorkerEntry } from './entry.js';
import { killSwitchSource } from './kill-switch.js';

type WorkerScriptInput =
  | { readonly killSwitch: true }
  | {
      readonly killSwitch: false;
      readonly info: WorkerBuildInfo;
      /** Vite root of the app. */
      readonly root: string;
      /** The `worker` option; `null` picks `src/sw.ts` or the built-in entry. */
      readonly worker: string | null;
      /**
       * Worker plugin specifiers the built-in entry imports, before the
       * `worker` halves of every capability the app depends on.
       */
      readonly plugins: ReadonlyArray<string>;
      readonly mode: string;
      readonly alias: AliasOptions;
      /**
       * The client environment's export conditions, so the worker reads each
       * package as the page does: from `src` through `@kestack/source` under
       * `vite dev`, from `dist` in a build.
       */
      readonly conditions: ReadonlyArray<string>;
      readonly minify: boolean;
    };

const entryChunkOf = (
  output: Rolldown.RolldownOutput | ReadonlyArray<Rolldown.RolldownOutput>,
): string => {
  const outputs = Array.isArray(output) ? output : [output];
  for (const { output: files } of outputs as Rolldown.RolldownOutput[]) {
    for (const file of files) {
      if (file.type === 'chunk' && file.isEntry) return file.code;
    }
  }
  throw new Error('web-platform/pwa: the worker build produced no entry chunk');
};

/**
 * The service worker script: the Kill Switch, or the worker entry bundled as
 * one classic (iife) script with its WorkerBuildInfo inlined. Nothing is
 * written; the caller decides where the script goes.
 */
export const workerScript = async (
  input: WorkerScriptInput,
): Promise<string> => {
  if (input.killSwitch) return killSwitchSource();
  const capabilities = capabilityHalves(input.root, 'worker');
  const plugins = [
    ...input.plugins,
    ...capabilities.filter((specifier) => !input.plugins.includes(specifier)),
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
