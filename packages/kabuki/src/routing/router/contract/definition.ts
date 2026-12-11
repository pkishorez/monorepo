import type {
  AnyPageDefinition,
  Codec,
  Metadata,
  Place,
  PlaceData,
  PlaceSchema,
  Read,
} from '../../page/index.ts';
import type { ScrollRestorationOptions } from './scroll-options.ts';

/** When a link preloads the Route it goes to: on hover or focus, once it scrolls into view, or never. */
export type Preload = 'intent' | 'viewport' | false;

/** What the Router reads of its definition besides the Routes. */
export interface Rooted<G extends AnyPageDefinition> {
  /** The root page's definition: its build is the Router's one Child. */
  readonly root: G;
  readonly options: {
    readonly base: string;
    readonly delay: number;
    readonly preload: { readonly mode: Preload; readonly delay: number };
    readonly scroll: ScrollRestorationOptions<never>;
  };
}

/** What the router needs of its definition. */
export interface RoutesLike<Route> extends Rooted<AnyPageDefinition> {
  readonly route: Codec<Route>;
  readonly read: (url: string) => Read<Route>;
  readonly path: (route: Route) => string;
  readonly metadata: (of: Route | string, data?: PlaceData) => Metadata;
  readonly places: (of: Route | string) => ReadonlyArray<Place>;
  /** Every place of the tree, as Schemas: what a Loader RPC is made from. */
  readonly every: ReadonlyArray<PlaceSchema>;
}
