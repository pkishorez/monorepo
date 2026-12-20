import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import type {
  Plugin,
  Rolldown,
  RunnableDevEnvironment,
  ViteDevServer,
} from 'vite';
import { fnv1a64 } from '../../pwa/build/index.ts';
import type { PwaOptions } from '../../pwa/build/index.ts';
import { noPwa, type PwaWritten, pwa } from '../../pwa/vite.ts';
import type { ClientAssets } from '../app/index.ts';
import type { CdnOptions, Renderer } from '../render/index.ts';
import {
  ENTRY,
  assetsFrom,
  findFiles,
  mentionsLazy,
  withIds,
} from './assets.ts';
import type { Files, Manifest } from './assets.ts';
import { writeSite } from './build.ts';

/** What `start()` takes. */
export interface StartOptions {
  /** The module that default-exports `Start.app(…)`: `src/app` by default. */
  readonly app?: string;
  /** The module that default-exports `Start.static(…)`: `src/static.server` by default, if it is there. */
  readonly static?: string;
  /** The path the app is served under, as its Routes' `base` says: `/` by default. */
  readonly base?: string;
  /** The PWA's options, or `false` (the default) for none. */
  readonly pwa?: PwaOptions | false;
  /** Pages drawn by a Worker on the CDN, not by the build: `cloudflare(…)`. */
  readonly cdn?: CdnOptions;
  /** Where the site lives, `https://acme.dev`: needed for `sitemap.xml`. */
  readonly site?: string;
  /** The worker halves of the plugins the app at `root` depends on, for the PWA's Service Worker: what a platform built on Kabuki adds. */
  readonly workerPlugins?: (root: string) => ReadonlyArray<string>;
  /** Told what the PWA build wrote, once its worker is written, and awaited: what a platform built on Kabuki adds. */
  readonly pwaWritten?: (pwa: PwaWritten) => Promise<void> | void;
}

/**
 * Pages drawn by a Worker on Cloudflare's CDN: `start({ cdn: cloudflare() })`.
 *
 * The app's Worker entry default-exports `virtual:kabuki/start/cdn` and
 * serves every path but `/assets/*` first (`run_worker_first`). A POST to
 * `revalidatePath` with `Authorization: Bearer <env[secret]>` and
 * `{ paths, warm? }` forgets those pages here, and in every data center when
 * `env[zone]` and `env[purgeToken]` are set.
 */
export const cloudflare = (
  options: Partial<Omit<CdnOptions, 'kind'>> = {},
): CdnOptions => ({
  kind: 'cloudflare',
  revalidatePath: options.revalidatePath ?? '/_kabuki/revalidate',
  secret: options.secret ?? 'KABUKI_REVALIDATE_SECRET',
  zone: options.zone ?? 'CF_ZONE_ID',
  purgeToken: options.purgeToken ?? 'CF_PURGE_TOKEN',
});

export interface StartRenderer {
  readonly client: string;
  readonly server: string;
  readonly prebundle: ReadonlyArray<string>;
}

export const CLIENT = 'virtual:kabuki/start/client';
export const RENDER = 'virtual:kabuki/start/render';
export const CDN = 'virtual:kabuki/start/cdn';

const RENDERER = 'kabuki_render';
const RENDERER_DIR = 'node_modules/.kabuki/render';
const RENDERER_FILE = 'render.mjs';
const OWN_MANIFEST = '.vite/kabuki-start.json';

const from = (file: string) => JSON.stringify(file.replace(/\\/g, '/'));

const imports = (files: Files) => [
  `import app from ${from(files.app)};`,
  files.statics
    ? `import statics from ${from(files.statics)};`
    : `const statics = undefined;`,
];

const modulesOf = (renderer: StartRenderer) => ({
  client: (files: Files) =>
    [
      `import { boot } from '${renderer.client}';`,
      `import app from ${from(files.app)};`,
      `const hot = import.meta.hot;`,
      `const booted = hot && hot.data.booted`,
      `  ? hot.data.booted.then((was) => (was.redraw(app), was))`,
      `  : boot(app);`,
      `if (hot) {`,
      `  hot.data.booted = booted;`,
      `  hot.accept();`,
      `}`,
    ].join('\n'),
  render: (files: Files) =>
    [
      `import { makeRenderer } from '${renderer.server}';`,
      ...imports(files),
      `export default (assets) => makeRenderer({ app, statics, assets });`,
    ].join('\n'),
  cdn: (files: Files, options: CdnOptions) =>
    [
      `import { serveCdn } from '${renderer.server}';`,
      ...imports(files),
      `export default serveCdn({ app, statics, options: ${JSON.stringify(options)} });`,
    ].join('\n'),
});

type MakeRenderer = (assets: ClientAssets) => Renderer;

const normalBase = (base: string | undefined) => {
  const trimmed = (base ?? '/').replace(/^\/*/, '/').replace(/\/*$/, '');
  return `${trimmed}/`;
};

const isPage = (url: string) => {
  const pathname = url.split(/[?#]/)[0]!;
  return (
    !/\.[^/]+$/.test(pathname) &&
    !pathname.startsWith('/@') &&
    !pathname.startsWith('/__') &&
    !pathname.includes('/node_modules/')
  );
};

const STYLE = /\.(?:css|less|sass|scss|styl|stylus|pcss|postcss|sss)(?:$|\?)/;
const NOT_A_SHEET = /[?&](?:inline|url|raw)(?:&|$)/;

const isSheet = (url: string) => STYLE.test(url) && !NOT_A_SHEET.test(url);

const devStyles = async (server: ViteDevServer, base: string) => {
  const client = server.environments.client;
  const seen = new Set<string>();
  const styles = new Set<string>();
  const visit = async (url: string): Promise<void> => {
    if (seen.has(url)) return;
    seen.add(url);
    await client.transformRequest(url);
    const module = await client.moduleGraph.getModuleByUrl(url);
    await Promise.all(
      [...(module?.importedModules ?? [])].map((imported) => {
        if (isSheet(imported.url)) styles.add(imported.url);
        else if (!imported.url.includes('/node_modules/'))
          return visit(imported.url);
        return undefined;
      }),
    );
  };
  const walked = await visit(CLIENT).then(
    () => true,
    () => false,
  );
  return walked
    ? [...styles].map((url) => `${base}${url.replace(/^\//, '')}`)
    : [];
};

const devMiddleware = (
  server: ViteDevServer,
  files: () => Files,
  base: () => string,
) => {
  const made = new WeakMap<MakeRenderer, Map<string, Renderer>>();
  const renderer = async (styles: ReadonlyArray<string> = []) => {
    const environment = server.environments[RENDERER] as RunnableDevEnvironment;
    const loaded = (await environment.runner.import(RENDER)) as {
      readonly default: MakeRenderer;
    };
    const drawn = made.get(loaded.default) ?? new Map<string, Renderer>();
    made.set(loaded.default, drawn);
    const known = drawn.get(styles.join('\n'));
    if (known) return known;
    const drawing = loaded.default({
      base: base(),
      entry: {
        script: `${base()}@id/__x00__${CLIENT}`,
        styles,
        preloads: [],
      },
      views: {},
    });
    drawn.set(styles.join('\n'), drawing);
    return drawing;
  };
  return async (
    request: IncomingMessage,
    response: ServerResponse,
    next: (error?: unknown) => void,
  ) => {
    const url = request.url ?? '/';
    const pathname = url.split(/[?#]/)[0]!;
    try {
      if (request.method !== 'GET') return next();
      if (
        pathname.startsWith(`${base()}_data/`) &&
        pathname.endsWith('.json')
      ) {
        if (!files().statics) return next();
        const value = await (await renderer()).data(pathname);
        response.statusCode = value === null ? 404 : 200;
        response.setHeader('content-type', 'application/json');
        response.setHeader('cache-control', 'no-store');
        return response.end(JSON.stringify(value ?? { error: 'NotFound' }));
      }
      if (!request.headers.accept?.includes('text/html') || !isPage(url))
        return next();
      const shell = await (
        await renderer(await devStyles(server, base()))
      ).shell();
      const html = await server.transformIndexHtml(url, shell);
      response.statusCode = 200;
      response.setHeader('content-type', 'text/html; charset=utf-8');
      response.setHeader('cache-control', 'no-store');
      response.end(html);
    } catch (error) {
      if (error instanceof Error) server.ssrFixStacktrace(error);
      next(error);
    }
  };
};

const resolved = (id: string) => `\0${id}`;

export const startWith =
  (renderer: StartRenderer) =>
  (options: StartOptions = {}): Plugin[] => {
    const modules = modulesOf(renderer);
    let root = process.cwd();
    const base = normalBase(options.base);
    const files = () => findFiles(root, options);
    let buildId: string | undefined;

    const own: Plugin = {
      name: '@kestack/kabuki/start',
      enforce: 'pre',

      config: {
        order: 'pre',
        handler(config, { command }) {
          root = path.resolve(config.root ?? process.cwd());
          if (config.base !== undefined && normalBase(config.base) !== base)
            throw new Error(
              `[@kestack/kabuki/start] Vite's base is '${config.base}' and start({ base }) is '${base}': set it once, in start({ base }), as the Routes' base`,
            );
          const found = findFiles(root, options);
          const client = config.environments?.client?.build;
          return {
            base,
            appType: 'custom',
            optimizeDeps: {
              entries: [found.app],
              include: [...renderer.prebundle],
            },
            environments: {
              client: {
                build: {
                  manifest:
                    client?.manifest || config.build?.manifest || OWN_MANIFEST,
                  rolldownOptions: { input: { [ENTRY]: CLIENT } },
                },
              },
              ...(command === 'build'
                ? {
                    [RENDERER]: {
                      consumer: 'server' as const,
                      resolve: { noExternal: true as const },
                      build: {
                        outDir:
                          config.environments?.[RENDERER]?.build?.outDir ??
                          path.join(root, RENDERER_DIR),
                        write: false,
                        rolldownOptions: {
                          input: { render: RENDER },
                          output: {
                            codeSplitting: false,
                            entryFileNames: RENDERER_FILE,
                          },
                        },
                      },
                    },
                  }
                : { [RENDERER]: { consumer: 'server' as const } }),
            },
            builder: {},
          };
        },
      },

      configResolved(config) {
        root = config.root;
      },

      resolveId(id) {
        if (id === CLIENT || id === RENDER || id === CDN) return resolved(id);
        return undefined;
      },

      load(id) {
        if (id === resolved(CLIENT)) return modules.client(files());
        if (id === resolved(RENDER)) return modules.render(files());
        if (id === resolved(CDN)) {
          if (!options.cdn)
            this.error(
              'virtual:kabuki/start/cdn is the CDN Worker, for start({ cdn: cloudflare() })',
            );
          return modules.cdn(files(), options.cdn);
        }
        return undefined;
      },

      async transform(code, id) {
        const file = id.split('?')[0]!;
        if (
          this.environment.config.consumer === 'client' &&
          /\.server\.[cm]?[jt]sx?$/.test(file)
        )
          this.error(
            `${path.relative(root, file)} runs at the build only, and something the browser loads imports it`,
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

      async buildApp(builder) {
        const client = builder.environments.client;
        const renderer = builder.environments[RENDERER];
        if (!client || !renderer) return;
        if (!client.isBuilt) await builder.build(client);
        const outDir = path.resolve(root, client.config.build.outDir);
        const setting = client.config.build.manifest;
        const manifestFile = path.join(
          outDir,
          typeof setting === 'string' ? setting : '.vite/manifest.json',
        );
        const manifestText = readFileSync(manifestFile, 'utf8');
        if (setting === OWN_MANIFEST)
          rmSync(path.dirname(manifestFile), { recursive: true, force: true });
        const assets = assetsFrom(
          JSON.parse(manifestText) as Manifest,
          client.config.base,
        );
        const { output } = (await builder.build(
          renderer,
        )) as Rolldown.RolldownOutput;
        const rendererFile = path.join(
          renderer.config.build.outDir,
          RENDERER_FILE,
        );
        mkdirSync(path.dirname(rendererFile), { recursive: true });
        writeFileSync(rendererFile, output[0].code);
        const loaded = (await import(
          `${pathToFileURL(rendererFile).href}?at=${Date.now()}`
        ).catch((cause: unknown) => {
          throw new Error(
            '[@kestack/kabuki/start] the build runs the app to draw its pages, and its modules failed as they loaded: read what only a browser has inside a Layer or an effect, never as a module loads',
            { cause },
          );
        })) as { readonly default: MakeRenderer };
        const drawing = loaded.default(assets);
        if (`${drawing.routes.base}/` !== assets.base)
          throw new Error(
            `[@kestack/kabuki/start] the Routes are under base '${drawing.routes.base || '/'}' and start({ base }) is '${assets.base}': give start the Routes' base`,
          );
        const written = await writeSite({
          outDir,
          publicDir: client.config.publicDir || false,
          renderer: drawing,
          assets,
          build: buildId ?? fnv1a64(manifestText),
          cdn: options.cdn !== undefined,
          site: options.site,
          warn: (message) =>
            client.logger.warn(`[@kestack/kabuki/start] ${message}`),
        });
        client.logger.info(
          `[@kestack/kabuki/start] wrote the App Shell and ${written.pages.length} page${written.pages.length === 1 ? '' : 's'}${options.cdn ? ' to the Pages manifest, for the CDN Worker to draw' : ''}`,
        );
      },

      configureServer(server) {
        server.middlewares.use(
          devMiddleware(server, files, () => server.config.base),
        );
      },
    };

    const pwaPlugins = options.pwa
      ? pwa(options.pwa, {
          ...(options.workerPlugins && {
            workerPlugins: options.workerPlugins,
          }),
          built: (id) => {
            buildId = id;
          },
          ...(options.pwaWritten && { written: options.pwaWritten }),
        })
      : [noPwa()];
    return [own, ...pwaPlugins];
  };
