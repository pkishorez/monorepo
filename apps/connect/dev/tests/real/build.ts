import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  createBuilder,
  defaultClientConditions,
  defaultServerConditions,
  type InlineConfig,
  type PluginOption,
} from 'vite';
import { pages } from '@kestack/auth-toolkit/worker/vite';

const PACKAGE = fileURLToPath(new URL('../../', import.meta.url));
const DEPLOY = fileURLToPath(new URL('../../../deploy/', import.meta.url));

const [hubOut, authOut] = process.argv.slice(2);
if (hubOut === undefined || authOut === undefined)
  throw new Error('build.ts <hub folder> <auth pages folder>');

const build = async (config: InlineConfig, outDir: string) => {
  const builder = await createBuilder({
    ...config,
    mode: 'production',
    logLevel: 'error',
    resolve: { conditions: ['@kestack/source', ...defaultClientConditions] },
    environments: {
      kabuki_render: {
        resolve: {
          conditions: ['@kestack/source', ...defaultServerConditions],
        },
      },
    },
    build: { outDir, emptyOutDir: true },
  });
  await builder.buildApp();
};

await build(
  { root: DEPLOY, configFile: join(DEPLOY, 'vite.config.ts') },
  hubOut,
);
await build(
  {
    root: PACKAGE,
    configFile: false,
    plugins: pages() as unknown as Array<PluginOption>,
  },
  authOut,
);
