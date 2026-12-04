import type { ComponentType, ReactNode } from 'react';
import type { Effect, Layer } from 'effect';
import type { Snapshot } from '../../../core/snapshot/index.ts';
import type { QueryCache } from '../../../query/index.ts';
import type { Attachment, ViewOf } from '../../../react/view/index.ts';
import type { Served } from '../../../routing/router/index.ts';
import type {
  Codec,
  Metadata,
  Place,
  PlaceData,
  PlaceSchema,
  RenderMode,
} from '../../../routing/route/index.ts';

/*
 * The app as Start holds it, on both sides: what `Start.app` makes, branded
 * so the server and the browser take only Start's own value from `src/app`.
 */

/** The app the Router serves: what `Router.view(router, AppView)` gives. */
export type ServedApp = ViewOf<any> & {
  /** The Router's Input at a URL. */
  readonly startAt: (url?: string) => { readonly route: any } | undefined;
  readonly href: (route: any) => string;
};

/** What a server needs of the Router besides its View: what `serving(router, view)` gives. */
export interface Serving {
  /** A Snapshot with each page's `data.loader` set from what its Loader came to, by dotted name. */
  readonly fill: (
    snapshot: Snapshot<any>,
    served: Readonly<Record<string, Served>>,
  ) => Snapshot<any>;
  /** Fills the Query cache from each page's `data.loader` in a Snapshot. */
  readonly seed: (snapshot: Snapshot<any>) => Effect.Effect<void, never, any>;
  /** The script that puts a page's scroll back before the app hydrates, or `null` where the Router restores none. */
  readonly restoreScroll: (route: any) => string | null;
  readonly routes: {
    readonly route: Codec<any>;
    readonly path: (route: any) => string;
    /** The Route of a path that names no page. */
    readonly NotFound: (of: { readonly path: string }) => any;
    /** Every place's path, as written from the root, by dotted name. */
    readonly paths: () => Readonly<Record<string, string>>;
    readonly metadata: (of: any, data?: PlaceData) => Metadata;
    readonly places: (of: any) => ReadonlyArray<Place>;
    readonly every: ReadonlyArray<PlaceSchema>;
    /** The root's Render Mode, which the places under it inherit. */
    readonly render: RenderMode;
    /** The root's own Metadata, under every place's. */
    readonly rootMetadata: Metadata;
  };
}

export type DocumentType = ComponentType<{ readonly children: ReactNode }>;

/** How the Query cache Start provides in the browser is made, as `QueryCache.layer` takes it. */
export type QueryCacheOptions = NonNullable<
  Parameters<(typeof QueryCache)['layer']>[0]
>;

export const APP = Symbol.for('@kestack/kabuki/start/app');

/** The app and what it needs in the browser: what `src/app` default-exports. */
export interface StartApp<A extends ServedApp = ServedApp> {
  readonly [APP]: true;
  readonly app: A;
  /** What a server needs of the Router besides the app's View. */
  readonly serving: Serving;
  /** What the app is called in the browser; the root Actor's name, `Router`, if none. */
  readonly name?: string;
  /** The HTML around the app; the plainest one if none. */
  readonly document?: DocumentType;
  /** What the App Shell shows until the browser has drawn the app. */
  readonly loading?: ReactNode;
  /** What the app's Actors Require in the browser, besides the URL, the Loaders and the Query cache. */
  readonly layer?: Layer.Layer<any, never, never>;
  /** How the Query cache Start provides in the browser is made: its `staleTime`, `gcTime`, `maxEntries` and `store`. */
  readonly queryCache?: QueryCacheOptions;
  /** What runs beside the app in the browser, such as a devtool. */
  readonly attach?: ReadonlyArray<Attachment>;
}

/** Why a file's default export is refused: only Start's own values are checked by type. */
export const refused = (file: string, what: string) =>
  new Error(
    `[@kestack/kabuki/start] ${file} must default-export ${what}, so it is checked by type`,
  );

/** Whether `value` is one of Start's own, by its brand. */
export const branded = (value: unknown, brand: symbol) =>
  typeof value === 'object' && value !== null && brand in value;

/** What `src/app` default-exports: `Start.app(…)`, and nothing else, so its Layer is checked. */
export const appOf = (exported: unknown): StartApp => {
  if (branded(exported, APP)) return exported as StartApp;
  throw refused('src/app', 'Start.app({ router, view, … })');
};
