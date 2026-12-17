import type { TemplateResult } from 'lit-html';
import type { AppRuntime } from '../../../shared/app/index.ts';
import { pwaIncluded } from '../../../shared/pwa/page/index.ts';
import { partsFrom } from '../../../shared/start/app/index.ts';
import type {
  AnyRouted,
  AppOptions as SharedOptions,
  Running,
  StartedWith,
  StartParts as SharedParts,
} from '../../../shared/start/app/index.ts';
import { pwaProvider } from '../pwa/provider.ts';
import { watch } from '../view/index.ts';
import type { DocumentPage } from './document.ts';

/** Any app lit's `Router.mount` gave. */
export type LitRouted = AnyRouted & ((instance: any) => TemplateResult);

/** Draws from the running app: from `null` on a server, until the app runs and once it stops. */
export type WithRuntime = (
  draw: (runtime: AppRuntime | null) => unknown,
) => unknown;

type Around = (app: unknown, withRuntime: WithRuntime) => unknown;

/** Draws the whole Document, as text: `<!doctype html>` first. */
export type DocumentOf = (page: DocumentPage) => string;

/** What `Start.app` takes. */
export type AppOptions<R extends LitRouted> = Omit<
  SharedOptions<R, DocumentOf, unknown>,
  'around'
> & {
  /**
   * What sits around the app inside `#root`, drawn and taken over with it.
   *
   * By default it registers the PWA's Service Worker, when the app is one; an
   * `around` of its own puts `pwaProvider` in itself. A devtool is drawn with
   * `withRuntime`.
   *
   * @example
   * around: (app, withRuntime) => html`${app}${withRuntime((runtime) => dock(runtime))}`
   */
  readonly around?: Around;
};

export type StartParts = SharedParts<LitRouted, DocumentOf, unknown>;

/** The app, its Document and what its Actors Require: what `src/app.ts` default-exports. */
export type StartApp = StartedWith<StartParts>;

const withPwa: Around = (app) => (pwaIncluded() ? pwaProvider(app) : app);

const none = () => null;
const deaf = () => () => {};

export const drawAround = (
  { around }: StartParts,
  app: unknown,
  running?: Running,
): unknown =>
  ((around as Around | undefined) ?? withPwa)(app, (draw) =>
    watch(running?.listen ?? deaf, running?.now ?? none, none, draw as never),
  );

/**
 * The app, its Document and what its Actors Require in the browser:
 * `export default Start.app({ routed: App, layer })` in `src/app.ts`.
 *
 * Leaving out a Capability a Route Actor Requires is a type error.
 */
export const app = <R extends LitRouted>(options: AppOptions<R>): StartApp =>
  partsFrom(options as SharedOptions<R, DocumentOf, unknown>);
