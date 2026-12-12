import { randomUUID } from 'node:crypto';
import { existsSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import { isRunnableDevEnvironment } from 'vite';
import type { Plugin, ViteDevServer } from 'vite';
import { dataRoot } from './data-root.ts';
import type { Build } from '../contract/index.ts';
import type { Handler, Platform } from '../platform/index.ts';
import { serveHandler } from './dev.ts';
import {
  BUILD,
  CLIENT,
  ENTRY,
  HANDLER,
  PRERENDER,
  WORKER,
  buildModule,
  clientEntry,
  devScripts,
  handlerModule,
  prerenderModule,
  workerEntry,
} from './entries.ts';
import { findFiles } from './files.ts';
import type { FileOptions } from './files.ts';
import { filesOf } from './manifest.ts';
import type { Manifest } from './manifest.ts';
import { mentionsLazy, withIds } from './lazy.ts';
import { draw, tellHost } from './prerender.ts';
import { DEV_STYLES, serveStyles } from './styles.ts';

export interface StartOptions extends FileOptions {
  /** Where the server runs, as its adapter says: `cloudflare()` or `nitro()` from `@kestack/kabuki/start/vite`, the latter beside Nitro's own plugin. */
  readonly platform: Platform;
}

const MANIFEST = '.vite/kabuki-start.json';

const DRAWS = 'prerender';
const DRAWN = 'node_modules/.kabuki-start/prerender';

const built = (): Map<string, Omit<Build, 'head'>> => {
  const key = Symbol.for('@kestack/kabuki/start/vite');
  const global = globalThis as { [key]?: Map<string, Omit<Build, 'head'>> };
  return (global[key] ??= new Map());
};

const resolved = (id: string) => `\0${id}`;

/**
 * Start's Vite plugin.
 *
 * Put it beside the React plugin: `plugins: [react(), start({ platform:
 * cloudflare() })]`.
 */
export const start = (options: StartOptions): Plugin => {
  let root = process.cwd();
  let base = '/';
  let server: ViteDevServer | undefined;
  const files = () => findFiles(root, options);

  const devBuild = async (): Promise<Build> => ({
    id: undefined,
    base,
    entry: {
      script: `${base}@id/__x00__${CLIENT}`,
      styles: [`${base}${DEV_STYLES}`],
      preloads: [],
    },
    views: null,
    head: server
      ? devScripts(
          await server.transformIndexHtml(
            '/',
            '<html><head></head><body></body></html>',
          ),
        )
      : [],
  });

  return {
    name: '@kestack/kabuki/start',
    enforce: 'pre',

    config: {
      order: 'pre',
      handler(config, { command }) {
        root = path.resolve(config.root ?? process.cwd());
        const input = (entry: Record<string, string>, inline = false) => {
          return 'rolldownVersion' in this.meta
            ? {
                rolldownOptions: {
                  input: entry,
                  ...(inline ? { output: { codeSplitting: false } } : {}),
                },
              }
            : {
                rollupOptions: {
                  input: entry,
                  ...(inline ? { output: { inlineDynamicImports: true } } : {}),
                },
              };
        };
        const outDir = (name: string) =>
          config.environments?.[name]?.build?.outDir ??
          path.join(config.build?.outDir ?? 'dist', name);
        const found = findFiles(root, options);
        return {
          ...options.platform.config,
          appType: 'custom',
          optimizeDeps: {
            entries: [found.app],
            include: ['react-dom/client'],
          },
          environments: {
            client: {
              build: {
                manifest:
                  config.environments?.client?.build?.manifest ||
                  config.build?.manifest ||
                  MANIFEST,
                outDir: outDir('client'),
                ...input({ [ENTRY]: CLIENT }),
              },
            },
            ssr: {
              ...(command === 'build'
                ? {
                    resolve: {
                      noExternal: true,
                      conditions: [...options.platform.conditions],
                    },
                  }
                : {}),
              build: {
                outDir: outDir('ssr'),
                ...input({ index: WORKER }, true),
              },
            },
            ...(command === 'build'
              ? {
                  [DRAWS]: {
                    consumer: 'server',
                    resolve: { noExternal: true },
                    build: {
                      outDir:
                        config.environments?.[DRAWS]?.build?.outDir ??
                        path.join(root, DRAWN),
                      emptyOutDir: true,
                      copyPublicDir: false,
                      ...input({ index: PRERENDER }, true),
                    },
                  },
                }
              : {}),
          },
          ...(config.builder?.buildApp
            ? {}
            : {
                builder: {
                  buildApp: async (builder) => {
                    for (const name of ['client', 'ssr']) {
                      const environment = builder.environments[name];
                      if (environment && !environment.isBuilt)
                        await builder.build(environment);
                    }
                  },
                },
              }),
        };
      },
    },

    configEnvironment(name, config) {
      if (name === 'client' || config.optimizeDeps?.noDiscovery !== false)
        return undefined;
      const found = files();
      return {
        optimizeDeps: {
          entries: [found.app, found.loaders].filter(
            (file): file is string => file !== undefined,
          ),
          include: [
            'effect',
            'react',
            'react/jsx-runtime',
            'react/jsx-dev-runtime',
            'react-dom/server',
          ],
        },
      };
    },

    configResolved(config) {
      root = config.root;
      base = config.base;
    },

    resolveId(id) {
      if ([HANDLER, WORKER, CLIENT, PRERENDER, BUILD].includes(id))
        return resolved(id);
      return undefined;
    },

    async load(id) {
      if (id === resolved(HANDLER)) return handlerModule(files());
      if (id === resolved(WORKER)) return workerEntry(options.platform);
      if (id === resolved(PRERENDER)) return prerenderModule(files());
      if (id === resolved(CLIENT))
        return clientEntry(
          files(),
          this.environment.config.command === 'serve'
            ? `${base}${DEV_STYLES}`
            : undefined,
        );
      if (id === resolved(BUILD)) {
        if (this.environment.config.command === 'serve')
          return buildModule(await devBuild());
        const client = built().get(root);
        if (!client)
          this.error(
            'the client was not built before the Worker: build with `vite build`, which builds the client first',
          );
        return buildModule({ ...client, head: [] });
      }
      return undefined;
    },

    async transform(code, id) {
      if (
        this.environment.config.consumer === 'client' &&
        /\.server\.[cm]?[jt]sx?$/.test(id.split('?')[0]!)
      )
        this.error(
          `${path.relative(root, id)} runs on the server only, and something the browser loads imports it`,
        );
      if (id.includes('/node_modules/') || !mentionsLazy(code))
        return undefined;
      const named = await withIds(
        code,
        root,
        async (specifier) => (await this.resolve(specifier, id))?.id,
      );
      return named === undefined ? undefined : { code: named, map: null };
    },

    writeBundle: {
      order: 'post',
      handler(output) {
        if (this.environment.name !== 'client') return;
        const setting = this.environment.config.build.manifest;
        const name =
          typeof setting === 'string' ? setting : '.vite/manifest.json';
        const dir = output.dir ?? this.environment.config.build.outDir;
        const file = path.resolve(root, dir, name);
        const manifest = JSON.parse(readFileSync(file, 'utf8')) as Manifest;
        const id = randomUUID();
        built().set(root, {
          id,
          base,
          data: dataRoot(base, id),
          ...filesOf(manifest, base),
        });
        if (name !== MANIFEST) return;
        rmSync(file);
        const folder = path.dirname(file);
        if (existsSync(folder) && readdirSync(folder).length === 0)
          rmSync(folder, { recursive: true });
      },
    },

    buildApp: {
      order: 'post',
      async handler(builder) {
        const client = builder.environments.client;
        const draws = builder.environments[DRAWS];
        if (!client || !draws) return;
        for (const name of ['client', 'ssr']) {
          const environment = builder.environments[name];
          if (environment && !environment.isBuilt)
            await builder.build(environment);
        }
        const kept = built().get(root);
        if (!kept?.data) return;
        if (!draws.isBuilt) await builder.build(draws);
        const outDir = path.resolve(root, client.config.build.outDir);
        const { pages, data } = await draw(
          path.resolve(root, draws.config.build.outDir, 'index.js'),
          outDir,
        );
        if (data > 0) await tellHost(options.platform, outDir, kept.data);
        client.logger.info(
          `[@kestack/kabuki/start] drew ${pages.length} page${pages.length === 1 ? '' : 's'} and the App Shell, and kept ${data} answer${data === 1 ? '' : 's'}`,
        );
      },
    },

    configureServer(dev) {
      server = dev;
      dev.middlewares.use(serveStyles(dev, () => [files().app]));
      return () => {
        const ssr = dev.environments.ssr;
        if (!ssr || !isRunnableDevEnvironment(ssr)) return;
        dev.middlewares.use(
          serveHandler(
            async () =>
              (
                (await ssr.runner.import(HANDLER)) as {
                  readonly default: Handler;
                }
              ).default,
            (error) => ssr.config.logger.error(error.stack ?? error.message),
          ),
        );
      };
    },
  };
};
