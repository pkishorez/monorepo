import { Schema } from 'effect';
import type { Effect } from 'effect';
import { Actor } from '../../../core/index.ts';
import type { Command } from '../../../core/index.ts';
import { moveOptions, reloadOptions } from '../../page/index.ts';
import type {
  AnyRoute,
  How,
  MoveOptions,
  ReloadOptions,
} from '../../page/index.ts';
import type { RoutesLike } from '../contract/index.ts';

export const HOW: ReadonlyArray<How> = [
  'load',
  'push',
  'replace',
  'back',
  'forward',
];
export const LANDS = [
  'push',
  'replace',
  'load',
  'arrive',
  'back',
  'forward',
  'reload',
] as const;
export type Lands = (typeof LANDS)[number];
export const HOPS = 8;

export interface PendingMove<Route> {
  readonly id: number;
  readonly to: Route;
  readonly how: Lands;
  readonly wanted: ReadonlyArray<string>;
  readonly hops: number;
  readonly since: number;
  readonly key: string | null;
  readonly said?: MoveOptions;
  readonly anew?: boolean;
  readonly hold?: boolean;
}

export interface Along {
  readonly hops?: number;
  readonly key?: string | null;
  readonly said?: MoveOptions | undefined;
}

export interface Entry<Route> {
  readonly key: string;
  readonly route: Route;
  readonly hash?: string;
}

export const scrollOf = (said: MoveOptions | undefined) => ({
  ...(said?.resetScroll === undefined ? {} : { resetScroll: said.resetScroll }),
  ...(said?.hashScrollIntoView === undefined
    ? {}
    : { hashScrollIntoView: said.hashScrollIntoView }),
});

export const saidOf = ({
  resetScroll,
  hash,
  hashScrollIntoView,
}: MoveOptions): MoveOptions => ({
  ...(resetScroll === undefined ? {} : { resetScroll }),
  ...(hash ? { hash } : {}),
  ...(hashScrollIntoView === undefined ? {} : { hashScrollIntoView }),
});

export const entryOf = <Route extends AnyRoute>(
  key: string,
  route: Route,
  hash?: string,
) => (hash ? { key, route, hash } : { key, route });

export interface RouterModel<Route> {
  readonly entries: ReadonlyArray<Entry<Route>>;
  readonly at: number;
  readonly session: string;
  readonly next: number;
  readonly move: {
    readonly from: Route | null;
    readonly to: Route;
    readonly how: How;
    readonly resetScroll?: boolean;
    readonly hashScrollIntoView?: MoveOptions['hashScrollIntoView'];
  };
  readonly pending: PendingMove<Route> | null;
  readonly holding: Route | null;
  readonly loads: number;
  readonly anew: boolean;
  readonly renew: number;
  readonly attached: boolean;
  readonly loaded: boolean;
}

export type RouterMessage<Route> =
  | ({ readonly _tag: 'Pushed'; readonly route: Route } & MoveOptions)
  | ({ readonly _tag: 'Replaced'; readonly route: Route } & MoveOptions)
  | { readonly _tag: 'Went'; readonly by: number }
  | { readonly _tag: 'WentBackTo'; readonly route: Route }
  | {
      readonly _tag: 'Arrived';
      readonly route: Route;
      readonly key: string | null;
      readonly url: string;
      readonly hash: string;
    }
  | { readonly _tag: 'Attached'; readonly session: string }
  | { readonly _tag: 'Left'; readonly url: string }
  | { readonly _tag: 'Waited'; readonly id: number }
  | { readonly _tag: 'Loaded'; readonly id: number }
  | {
      readonly _tag: 'Redirected';
      readonly id?: number;
      readonly route: Route;
    }
  | {
      readonly _tag: 'RedirectedAway';
      readonly href: string;
      readonly id?: number;
    }
  | ({ readonly _tag: 'Reloaded' } & ReloadOptions)
  | { readonly _tag: 'Preloading'; readonly route: Route };

export interface RouterInput<Route> {
  readonly route: Route;
}

export type Single = { readonly _tag: 'Single' };

export type Send<Route> = (
  message: RouterMessage<Route>,
) => Effect.Effect<void>;

export type Cmd = Command<unknown, any>;
export type Out = {
  readonly model?: unknown;
  readonly command?: Cmd | ReadonlyArray<Cmd>;
};

export const shapeOf = <Route extends AnyRoute>(routes: RoutesLike<Route>) => {
  const RouteSchema = routes.route;
  const actor = Actor.define('Router', {
    input: Schema.UndefinedOr(Schema.Struct({ route: RouteSchema })),
    model: Schema.Struct({
      entries: Schema.Array(
        Schema.Struct({
          key: Schema.String,
          route: RouteSchema,
          hash: Schema.optionalKey(Schema.String),
        }),
      ),
      at: Schema.Number,
      session: Schema.String,
      next: Schema.Number,
      move: Schema.Struct({
        from: Schema.NullOr(RouteSchema),
        to: RouteSchema,
        how: Schema.Literals(HOW),
        resetScroll: moveOptions.resetScroll,
        hashScrollIntoView: moveOptions.hashScrollIntoView,
      }),
      pending: Schema.NullOr(
        Schema.Struct({
          id: Schema.Number,
          to: RouteSchema,
          how: Schema.Literals(LANDS),
          wanted: Schema.Array(Schema.String),
          hops: Schema.Number,
          since: Schema.Number,
          key: Schema.NullOr(Schema.String),
          said: Schema.optionalKey(Schema.Struct(moveOptions)),
          anew: Schema.optionalKey(Schema.Boolean),
          hold: Schema.optionalKey(Schema.Boolean),
        }),
      ),
      holding: Schema.NullOr(RouteSchema),
      loads: Schema.Number,
      anew: Schema.Boolean,
      renew: Schema.Number,
      attached: Schema.Boolean,
      loaded: Schema.Boolean,
    }),
    message: {
      Pushed: Schema.Struct({ route: RouteSchema, ...moveOptions }).annotate({
        description:
          'Goes to a route, as a link does, adding a history entry; a route is written as in model.entries, and `hash` names an element to scroll to.',
      }),
      Replaced: Schema.Struct({ route: RouteSchema, ...moveOptions }).annotate({
        description:
          'Goes to a route in place of the current history entry, so Back skips it; a route is written as in model.entries.',
      }),
      Went: Schema.Struct({ by: Schema.Number }).annotate({
        description:
          "Moves `by` entries through the history, -1 back and 1 forward, as the browser's Back and Forward do.",
      }),
      WentBackTo: Schema.Struct({ route: RouteSchema }).annotate({
        description:
          "Goes back to `route` when it is the entry before, else puts it in place of the current entry, as a page's own Back link does.",
      }),
      Arrived: {
        route: RouteSchema,
        key: Schema.NullOr(Schema.String),
        url: Schema.String,
        hash: Schema.String,
      },
      Attached: { session: Schema.String },
      Left: { url: Schema.String },
      Waited: { id: Schema.Number },
      Loaded: { id: Schema.Number },
      Redirected: {
        id: Schema.optionalKey(Schema.Number),
        route: RouteSchema,
      },
      RedirectedAway: {
        href: Schema.String,
        id: Schema.optionalKey(Schema.Number),
      },
      Reloaded: Schema.Struct(reloadOptions).annotate({
        description:
          'Loads the Queries of the pages shown again; anew: true clears the Query cache and makes those pages again, as after the signed-in account changed, and hold: true keeps what is shown until the new data comes.',
      }),
      Preloading: { route: RouteSchema },
    },
  } as never);
  return actor;
};
