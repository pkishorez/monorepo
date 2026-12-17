import type { Module, VNode } from 'snabbdom';
import { pwaIncluded } from '../../../shared/pwa/page/index.ts';
import { partsFrom, partsOf } from '../../../shared/start/app/index.ts';
import type {
  AnyRouted,
  AppOptions as SharedOptions,
  PageDrawing,
  StartedWith,
  StartParts as SharedParts,
} from '../../../shared/start/app/index.ts';
import { pwaProvider } from '../pwa/provider.ts';

/** What the Document is drawn with. */
export interface DocumentProps {
  /** `#root`, to put in `<body>`. */
  readonly children: VNode;
  /** What `Start.head` and `Start.scripts` draw their tags from. */
  readonly drawing: PageDrawing;
}

/** The HTML around the app, as one `h('html', …)`. */
export type DocumentOf = (page: DocumentProps) => VNode;

/** Any app Snabbdom's `Router.mount` gave. */
export type SnabbdomRouted = AnyRouted & ((instance: any) => VNode);

/** What `Start.app` takes. */
export type AppOptions<R extends SnabbdomRouted> = SharedOptions<
  R,
  DocumentOf,
  VNode
> & {
  /** Snabbdom modules of the app's own, run after the ones every View has. */
  readonly modules?: ReadonlyArray<Module>;
};

export interface StartParts extends SharedParts<
  SnabbdomRouted,
  DocumentOf,
  VNode
> {
  readonly modules: ReadonlyArray<Module> | undefined;
}

/** The app, its Document and what its Actors Require: what `src/app.ts` default-exports. */
export type StartApp = StartedWith<StartParts>;

const withPwa = (app: VNode): VNode => (pwaIncluded() ? pwaProvider(app) : app);

export const aroundOf = ({ around = withPwa }: StartParts) => around;

/**
 * The app, its Document and what its Actors Require in the browser:
 * `export default Start.app({ routed: App, layer })` in `src/app.ts`.
 *
 * Leaving out a Capability a Route Actor Requires is a type error.
 */
export const app = <R extends SnabbdomRouted>(
  options: AppOptions<R>,
): StartApp => ({
  '~start': { ...partsOf(partsFrom(options)), modules: options.modules },
});
