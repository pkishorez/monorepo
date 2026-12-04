import type { ReactNode } from 'react';
import type { Layer } from 'effect';
import type { AnyActor } from '../../core/actor/index.ts';
import type { Needs } from '../../core/runtime/index.ts';
import type { QueryCache } from '../../query/index.ts';
import { Router } from '../../routing/index.ts';
import { serving } from '../../routing/router/index.ts';
import type { Navigation } from '../../routing/index.ts';
import type { Attachment, ViewOf } from '../../react/view/index.ts';
import type { PageBuild, PageDefinition } from '../../routing/page/index.ts';
import { APP } from './protocol/index.ts';
import type {
  DocumentType,
  QueryCacheOptions,
  StartApp,
} from './protocol/index.ts';

/*
 * What `src/app` hands Start, on both sides: `Start.app({ router, view,
 * document, loading, layer, queryCache })`, the app's router and the View
 * of its root page, its Document, what the App Shell shows until the app is
 * drawn, what its Actors Require in the browser, checked against them, and
 * how the Query cache Start provides is made. Start reads nothing else
 * there, so the check cannot be skipped.
 */

/** What the root page's build still needs from above, besides what the Router and Start Provide. */
type NeedsOf<A> = Exclude<Needs<A>, Navigation | QueryCache>;

/** The app's Layer, which must cover every Capability the tree still needs. */
type LayerOption<A> = [NeedsOf<A>] extends [never]
  ? { readonly layer?: Layer.Layer<never, never, never> }
  : { readonly layer: Layer.Layer<NeedsOf<A>, never, never> };

/** What `Start.app` takes. */
export type AppOptions<G extends PageDefinition, A extends PageBuild<G>> = {
  /** Every Route of the app: `Router.define(() => App, { … })`. */
  readonly router: { readonly root: G };
  /** The View of the router's root page's build. */
  readonly view: ViewOf<A>;
  /** The HTML around the app; the plainest one if none. */
  readonly document?: DocumentType;
  /**
   * What the App Shell shows until the browser has drawn the app: in its
   * HTML, so it paints before any script runs. Nothing if none.
   */
  readonly loading?: ReactNode;
  /**
   * What the app is called in the browser, as a devtool lists it: its
   * History and its Window are kept under this name. `Router`, the root
   * Actor's name, if none, the same for every Start app.
   */
  readonly name?: string;
  /**
   * What runs beside the app in the browser, such as a devtool: each is
   * called with the app once its Runtime is made, and what it returns
   * when the app goes, as after a hot reload. Never on the server.
   */
  readonly attach?: ReadonlyArray<Attachment>;
  /**
   * How the Query cache Start provides in the browser is made, as
   * `QueryCache.layer` takes it: its `staleTime`, `gcTime`, `maxEntries`,
   * and the `store` the Queries with `persist` are kept in.
   */
  readonly queryCache?: QueryCacheOptions;
} & LayerOption<A>;

/**
 * The app, its Document, and what its Actors Require in the browser:
 * `export default Start.app({ router, view, document, layer })`, where
 * `view` draws the build of the router's root page. Leaving out a
 * Capability the app Requires is a type error.
 */
export const app = <G extends PageDefinition, A extends PageBuild<G>>(
  options: AppOptions<G, A>,
): StartApp => {
  const { router, view, document, loading, name, attach, queryCache } = options;
  const { layer } = options as {
    readonly layer?: Layer.Layer<any, never, never>;
  };
  const routed = Router.view(
    router as never,
    view as unknown as ViewOf<AnyActor>,
  );
  return {
    [APP]: true,
    app: routed,
    serving: serving(router as never, routed),
    ...(document && { document }),
    ...(loading !== undefined && { loading }),
    ...(name && { name }),
    ...(layer && { layer }),
    ...(attach && { attach }),
    ...(queryCache && { queryCache }),
  } as unknown as StartApp;
};
