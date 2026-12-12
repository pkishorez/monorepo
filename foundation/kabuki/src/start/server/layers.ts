import { Context, Effect, Layer } from 'effect';
import type { AnyLoader, RequiredBy, StaticOf } from '../../routing/index.ts';
import { branded, refused } from '../app/index.ts';

type AnyLoaders = Readonly<Record<string, AnyLoader>>;

/**
 * The platform's env, as its adapter hands it with each request: a Worker's
 * bindings, or the process's.
 *
 * Read it typed with `Start.env<WorkerEnv>()`.
 */
export class Env extends Context.Service<Env, unknown>()(
  '@kestack/kabuki/start/Env',
) {}

/** The request being answered: for the visitor and the dynamic and client Loaders, never a static one. */
export class Request extends Context.Service<Request, globalThis.Request>()(
  '@kestack/kabuki/start/Request',
) {}

/**
 * Headers for the response to the request being answered, as a refreshed
 * session's `set-cookie`: for the visitor and the dynamic and client
 * Loaders, never a static one, whose page is kept for everyone.
 */
export class ResponseHeaders extends Context.Service<
  ResponseHeaders,
  { readonly append: (name: string, value: string) => Effect.Effect<void> }
>()('@kestack/kabuki/start/ResponseHeaders') {}

/** The platform's env, typed as the app says it is: `yield* Start.env<WorkerEnv>()`. */
export const env = <E>(): Effect.Effect<E, never, Env> =>
  Env.use((given) => Effect.succeed(given as E));

type FromRequest = Request | ResponseHeaders;

export interface Layers {
  readonly layer?: Layer.Layer<any, unknown, Env>;
  readonly visitor?: Layer.Layer<any, unknown, any>;
}

const SERVER = Symbol.for('@kestack/kabuki/start/server');

export interface StartServer<L = AnyLoaders> {
  readonly [SERVER]: true;
  readonly loaders: L;
  readonly layers: Layers;
}

type ServicesOf<L, K extends keyof L> = {
  [P in K]-?: RequiredBy<L[P]>;
}[K];

type Names<L> = keyof L & string;
type StaticNeeds<L> = ServicesOf<L, StaticOf<L> & Names<L>>;
type LaterNeeds<L> = ServicesOf<L, Exclude<Names<L>, StaticOf<L>>>;

type Missing<Need, Given, Says extends string> = [
  Exclude<Need, Given>,
] extends [never]
  ? unknown
  : { readonly [K in Says]: Exclude<Need, Given> };

type Covered<L, A, V, RV> = Missing<
  StaticNeeds<L>,
  A | Env,
  'static Loaders Require what the layer does not give'
> &
  Missing<
    LaterNeeds<L>,
    A | V | Env | FromRequest,
    'dynamic and client Loaders Require what neither the layer nor the visitor gives'
  > &
  Missing<
    RV,
    A | Env | FromRequest,
    'the visitor Requires what the layer does not give'
  >;

export interface ServerLayers<A, RA, V, RV> {
  /**
   * Made once, the first time a Loader needs it, and kept for every request:
   * clients of bindings, config, caches.
   */
  readonly layer?: Layer.Layer<A, unknown, RA> &
    Missing<RA, Env, 'the layer is made once: it may Require only Start.Env'>;
  /**
   * Made for each request that loads a dynamic or client place: who is signed
   * in.
   */
  readonly visitor?: Layer.Layer<V, unknown, RV>;
}

export interface ServerOf<A, V, RV> {
  /** The Loaders, checked against both Layers: what `src/loaders.server` default-exports. */
  readonly loaders: <const L extends AnyLoaders>(
    loaders: L & Covered<L, A, V, RV>,
  ) => StartServer<L>;
}

const served = <L>(loaders: L, layers: Layers): StartServer<L> => ({
  [SERVER]: true,
  loaders,
  layers: {
    ...(layers.layer !== undefined && { layer: layers.layer }),
    ...(layers.visitor !== undefined && { visitor: layers.visitor }),
  },
});

const isLayers = (given: object): given is Layers =>
  Object.keys(given).length > 0 &&
  Object.entries(given).every(
    ([key, value]) =>
      (key === 'layer' || key === 'visitor') && Layer.isLayer(value),
  );

/**
 * What `src/loaders.server` default-exports.
 *
 * Loaders that Require nothing are given alone: `Start.server(loaders)`, a type
 * error if any of them Requires something. Otherwise what they Require comes
 * first, as two Layers, both optional, then the Loaders, checked against both:
 * `Start.server({ layer, visitor }).loaders(loaders)`.
 */
export function server<const L extends AnyLoaders>(
  loaders: L & Covered<L, never, never, never>,
): StartServer<L>;
export function server<A = never, RA = never, V = never, RV = never>(
  layers?: ServerLayers<A, RA, V, RV>,
): ServerOf<A, V, RV>;
export function server(
  given?: object,
): StartServer<AnyLoaders> | ServerOf<unknown, unknown, unknown> {
  if (given !== undefined && !isLayers(given))
    return served(given as AnyLoaders, {});
  const layers = (given ?? {}) as Layers;
  return { loaders: (loaders) => served(loaders, layers) };
}

export const serverOf = (exported: unknown): StartServer => {
  if (exported === undefined)
    return { [SERVER]: true, loaders: {}, layers: {} };
  if (branded(exported, SERVER)) return exported as StartServer;
  throw refused(
    'src/loaders.server',
    'Start.server(loaders), or Start.server({ layer, visitor }).loaders(loaders)',
  );
};

/**
 * Start, as `src/loaders.server` writes it: `Start.server(loaders)`, or
 * `Start.server({ layer, visitor }).loaders(loaders)`, the Loaders with
 * what they Require on the server; `Start.env()`, the platform's env, typed; and the services Start
 * gives what is made for a request: `Start.Env`, `Start.Request` and
 * `Start.ResponseHeaders`.
 */
export const Start = { server, env, Env, Request, ResponseHeaders };
