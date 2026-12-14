import type { InputProps } from 'alchemy';
import { Website, type WorkerBindingProps } from '@alchemy.run/cloudflare';
import { Effect } from 'effect';
import { type Address, portlessPort, type Where, where } from './stage.ts';

const COMPATIBILITY = {
  date: '2025-07-04',
  flags: ['nodejs_compat'],
} as const;

export interface SiteOptions extends Address {
  /** The resource's id in the Stack, `Site` by default; changing it replaces the Worker. */
  readonly id?: string;
  /**
   * How the Worker meets the built files: files first, then the Worker, by default.
   *
   * `static`: no Worker code, only the files, with `index.html`, the App
   * Shell, for any path that is not one: an app whose Home is not drawn at the
   * build. `pages`: no Worker code, every page drawn at the build, and a path
   * with no file a 404 with the not-found page, `404.html`.
   * `worker-first`: the Worker answers every path but `/assets/*`, as a Worker
   * that draws pages on the CDN needs.
   */
  readonly assets?: 'static' | 'pages' | 'worker-first';
}

const ASSETS = {
  static: { notFoundHandling: 'single-page-application' },
  pages: { notFoundHandling: '404-page' },
  'worker-first': { runWorkerFirst: ['/*', '!/assets/*'] },
} as const;

/**
 * A Kabuki Start app as a Cloudflare Website.
 *
 * The built assets, alone with `assets: 'static'`, or behind the app's own
 * Worker, which serves them from `env.ASSETS`. On its own domain on a
 * deployed Stage, on Portless's port under `alchemy dev`,
 * which it fails on if that port is taken rather than serve beside it.
 * What the app adds, such as `env`, `bindings` or another
 * `compatibility`, comes from `props`, given where the Stage serves.
 */
export const Site = <
  const Bindings extends WorkerBindingProps = {},
  Req = never,
>(
  options: SiteOptions,
  props?: (
    at: Where,
  ) => Effect.Effect<InputProps<Website.ViteProps<Bindings>>, never, Req>,
) =>
  Website.Vite<Bindings, Req | Effect.Services<ReturnType<typeof where>>>(
    options.id ?? 'Site',
    Effect.gen(function* () {
      const at = yield* where(options);
      const own = props ? yield* props(at) : undefined;
      const assets = options.assets ? ASSETS[options.assets] : undefined;
      return {
        compatibility: COMPATIBILITY,
        dev: at.dev ? { port: portlessPort(), strictPort: true } : undefined,
        domain: at.domain(),
        ...own,
        ...(options.assets === 'static' || options.assets === 'pages'
          ? { main: undefined }
          : {}),
        ...(assets
          ? { assets: { ...assets, ...(own?.assets as object | undefined) } }
          : {}),
      } as InputProps<Website.ViteProps<Bindings>>;
    }),
  );
