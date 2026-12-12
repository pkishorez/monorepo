import { type AliasOptions, build, type Rolldown } from 'vite';
import type { WorkerBuildInfo } from '../../shared/config/index.js';
import { pluginHalves } from '../../../../native/plugins/node/index.ts';
import { buildModulePlugin } from './build-module.js';
import { resolveWorkerEntry } from './entry.js';
import { killSwitchSource } from './kill-switch.js';

type WorkerScriptInput =
  | { readonly killSwitch: true }
  | {
      readonly killSwitch: false;
      readonly info: WorkerBuildInfo;
      readonly root: string;
      readonly worker: string | null;
      readonly plugins: ReadonlyArray<string>;
      readonly mode: string;
      readonly alias: AliasOptions;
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

export const workerScript = async (
  input: WorkerScriptInput,
): Promise<string> => {
  if (input.killSwitch) return killSwitchSource();
  const halves = pluginHalves(input.root, 'worker');
  const plugins = [
    ...input.plugins,
    ...halves.filter((specifier) => !input.plugins.includes(specifier)),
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
