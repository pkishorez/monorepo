import type { ReactNode } from 'react';
import type { Layer } from 'effect';
import type { AnyActor, Needs } from '../../core/index.ts';
import type { QueryCache } from '../../query/index.ts';
import { Router, serving } from '../../routing/index.ts';
import type {
  Navigation,
  PageBuild,
  PageDefinition,
} from '../../routing/index.ts';
import type { Attachment, ViewOf } from '../../react/index.ts';
import { APP } from './protocol/index.ts';
import type {
  DocumentType,
  QueryCacheOptions,
  StartApp,
} from './protocol/index.ts';

type NeedsOf<A> = Exclude<Needs<A>, Navigation | QueryCache>;

type LayerOption<A> = [NeedsOf<A>] extends [never]
  ? { readonly layer?: Layer.Layer<never, never, never> }
  : { readonly layer: Layer.Layer<NeedsOf<A>, never, never> };

export type AppOptions<G extends PageDefinition, A extends PageBuild<G>> = {
  readonly router: { readonly root: G };
  readonly view: ViewOf<A>;
  readonly document?: DocumentType;
  readonly loading?: ReactNode;
  readonly name?: string;
  readonly attach?: ReadonlyArray<Attachment>;
  readonly queryCache?: QueryCacheOptions;
} & LayerOption<A>;

/**
 * The app, its Document, and what its Actors Require in the browser: `export
 * default Start.app({ router, view, document, layer })`, where `view` draws the
 * build of the router's root page.
 *
 * Leaving out a Capability the app Requires is a type error.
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
