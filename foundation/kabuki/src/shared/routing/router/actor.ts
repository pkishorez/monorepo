import { Effect, Exit, Layer, Option, Queue, Schema } from 'effect';
import type { Scope } from 'effect';
import { Actor, Command } from '../../../core/index.ts';
import type { AnyActor } from '../../../core/index.ts';
import type { RouteEncoded, Routes } from '../route/index.ts';
import { Adapter } from './adapter.ts';
import {
  Navigation,
  attempted,
  blockerFor,
  hold,
  saveScroll,
  staticData,
} from './navigation.ts';
import type { AnyRoute, MoveKind, MoveOptions } from './navigation.ts';

/** One step of the Router's history. */
export interface Entry {
  readonly key: string;
  /** Path, search and hash, base included: what the Adapter shows for it. */
  readonly url: string;
  /** null when the URL names no Route. */
  readonly route: AnyRoute | null;
  /** The path that names no Route, without the base; null when it names one. */
  readonly notFound: string | null;
}

/** The last change of the current entry. */
export interface Move {
  readonly kind: MoveKind;
  /** The index of the entry it came from; null for the load. */
  readonly from: number | null;
  /** `false` when the move said to leave the page scrolled as it is. */
  readonly resetScroll: boolean;
}

/** A Static Data file the Router holds: its JSON, or why it did not load. */
export type Loaded =
  | { readonly _tag: 'Ready'; readonly value: Schema.Json }
  | { readonly _tag: 'Failed'; readonly message: string };

export interface RouterModel {
  readonly entries: ReadonlyArray<Entry>;
  readonly at: number;
  /** The counter the next entry's key is made from. */
  readonly next: number;
  readonly move: Move;
  /** Each Static Data file by its url: kept only for entries near the current one. */
  readonly data: Readonly<Record<string, Loaded>>;
}

/** The Router's Input: a URL, and Static Data already at hand, by url, as JSON. */
export interface RouterInput {
  readonly url: string;
  /** The key the Adapter's entry already has, from a load before this one: the entry keeps it. */
  readonly key?: string;
  readonly data?: Readonly<Record<string, Schema.Json>>;
}

/** A Route level's Static Data, as the Route Actors are handed it. */
export type NodeData =
  | { readonly _tag: 'Loading'; readonly url: string }
  | {
      readonly _tag: 'Ready';
      readonly url: string;
      readonly value: Schema.Json;
    }
  | { readonly _tag: 'Failed'; readonly url: string; readonly message: string };

/** One level of the current Route, as the Route Actor above it hands it down in Props. */
export interface RouteNode {
  /** Dotted from the root, `Projects.Task`; `''` at the root. */
  readonly name: string;
  /** Every param down to this level, as the URL writes them. */
  readonly params: Readonly<Record<string, string>>;
  /** Every query field down to this level, as the URL writes them. */
  readonly query: Readonly<Record<string, string>>;
  /** The URL's whole query, without `?`, as written: the fields no Route declares too. */
  readonly search: string;
  /** null when the level has no Static Data. */
  readonly data: NodeData | null;
  readonly child: RouteNode | null;
  /** The path that names no Route; only at the root. */
  readonly notFound: string | null;
}

const NEAR = 5;

const EntrySchema = (route: Schema.Codec<AnyRoute, RouteEncoded>) =>
  Schema.Struct({
    key: Schema.String,
    url: Schema.String,
    route: Schema.NullOr(route),
    notFound: Schema.NullOr(Schema.String),
  });

const LoadedSchema = Schema.Union([
  Schema.TaggedStruct('Ready', { value: Schema.Json }),
  Schema.TaggedStruct('Failed', { message: Schema.String }),
]);

const MoveSchema = Schema.Struct({
  kind: Schema.Literals(['load', 'push', 'replace', 'back', 'forward']),
  from: Schema.NullOr(Schema.Number),
  resetScroll: Schema.Boolean,
});

const origin = 'http://kabuki.invalid';

const after = (key: string, next: number) => {
  const counted = Number(key);
  return Number.isSafeInteger(counted) ? Math.max(next, counted + 1) : next;
};

export const landing = (
  routes: Routes<any>,
  url: string,
): Omit<Entry, 'key'> => {
  const { pathname, search, hash } = new URL(url, origin);
  const read = routes.read(`${pathname}${search}`);
  if (read._tag === 'Found')
    return { url: `${read.path}${hash}`, route: read.route, notFound: null };
  if (read._tag === 'Redirect')
    return {
      url: `${routes.path(read.to)}${hash}`,
      route: read.to,
      notFound: null,
    };
  const based =
    routes.base &&
    (pathname === routes.base || pathname.startsWith(`${routes.base}/`))
      ? pathname
      : `${routes.base}${pathname}`;
  return { url: `${based}${search}${hash}`, route: null, notFound: read.path };
};

export interface RouterParts {
  readonly app: AnyActor;
  readonly preload: (route: AnyRoute) => Promise<void>;
}

type Held = { readonly model: RouterModel };

interface RouterSelf {
  readonly get: Effect.Effect<Held>;
  readonly changes: Effect.Effect<Queue.Dequeue<Held>, never, Scope.Scope>;
  readonly send: (message: {
    readonly _tag: string;
    readonly [field: string]: unknown;
  }) => Effect.Effect<unknown>;
}

export const readerOf = (routes: Routes<any>) => {
  const encode = Schema.encodeSync(
    routes.schema as unknown as Schema.Codec<AnyRoute, RouteEncoded>,
  );
  const files = new WeakMap<object, ReadonlyArray<readonly [string, string]>>();
  const filesOf = (route: AnyRoute | null) => {
    if (!route) return [];
    let found = files.get(route);
    if (!found)
      files.set(
        route,
        (found = routes
          .dataOf(route as never)
          .map(({ name, url }) => [name, url] as const)),
      );
    return found;
  };
  const urlsOf = (route: AnyRoute | null) =>
    filesOf(route).map(([, url]) => url);
  const current = (model: RouterModel) => model.entries[model.at]!;
  const missing = (model: RouterModel) =>
    urlsOf(current(model).route).filter((url) => !(url in model.data));

  const nodes = new WeakMap<object, RouteNode>();
  const nodeOf = (model: RouterModel): RouteNode => {
    const known = nodes.get(model);
    if (known) return known;
    const entry = current(model);
    const urls = new Map(filesOf(entry.route));
    const search = new URL(entry.url, origin).search.slice(1);
    const stateOf = (url: string): NodeData => {
      const loaded = model.data[url];
      return !loaded
        ? { _tag: 'Loading', url }
        : loaded._tag === 'Ready'
          ? { _tag: 'Ready', url, value: loaded.value }
          : { _tag: 'Failed', url, message: loaded.message };
    };
    const level = (
      at: RouteEncoded | null,
      above: RouteNode,
    ): RouteNode | null => {
      if (!at) return null;
      const name = above.name ? `${above.name}.${at._tag}` : at._tag;
      const url = urls.get(name);
      const node: RouteNode = {
        name,
        params: { ...above.params, ...at.params },
        query: { ...above.query, ...at.query },
        search,
        data: url === undefined ? null : stateOf(url),
        child: null,
        notFound: null,
      };
      return { ...node, child: level(at.child, node) };
    };
    const root: RouteNode = {
      name: '',
      params: {},
      query: {},
      search,
      data: null,
      child: null,
      notFound: entry.notFound,
    };
    const made = {
      ...root,
      child: level(entry.route && encode(entry.route), root),
    };
    nodes.set(model, made);
    return made;
  };
  return { urlsOf, current, missing, nodeOf };
};

export const routerOf = (routes: Routes<any>, parts: RouterParts) => {
  const { urlsOf, current, missing, nodeOf } = readerOf(routes);
  const near = (entries: ReadonlyArray<Entry>, at: number) =>
    new Set(
      entries
        .slice(Math.max(0, at - NEAR), at + NEAR + 1)
        .flatMap((entry) => urlsOf(entry.route)),
    );
  const pruned = (
    data: RouterModel['data'],
    entries: ReadonlyArray<Entry>,
    at: number,
  ) => {
    const keep = near(entries, at);
    return Object.fromEntries(
      Object.entries(data).filter(([url]) => keep.has(url)),
    );
  };

  const going = Command.make('go', {
    args: {
      by: Schema.Number,
      url: Schema.String,
      key: Schema.String,
      from: Schema.String,
    },
    run: ({ by, url, key, from }) =>
      Effect.gen(function* () {
        const adapter = yield* Effect.serviceOption(Adapter);
        if (Option.isSome(adapter)) return adapter.value.go(by);
        if (!(yield* attempted({ url, kind: by < 0 ? 'back' : 'forward' })))
          return;
        saveScroll(from);
        return { _tag: 'Arrived', url, key } as const;
      }),
  });
  const preloading = Command.make('preload data', {
    args: { urls: Schema.Array(Schema.String) },
    run: ({ urls }) =>
      Effect.map(staticData, (data) => {
        for (const url of urls) data.preload(url);
      }),
  });

  const pushed = (
    model: RouterModel,
    url: string,
    replace: boolean,
    resetScroll = true,
  ): Partial<RouterModel> => {
    const entry = { key: String(model.next), ...landing(routes, url) };
    const at = replace ? model.at : model.at + 1;
    const entries = [
      ...model.entries.slice(0, at),
      entry,
      ...(replace ? model.entries.slice(at + 1) : []),
    ];
    return {
      entries,
      at,
      next: model.next + 1,
      move: { kind: replace ? 'replace' : 'push', from: model.at, resetScroll },
      data: pruned(model.data, entries, at),
    };
  };

  const adopted = (
    model: RouterModel,
    url: string,
    key: string,
    kind: 'back' | 'forward',
  ): Partial<RouterModel> => {
    const entry = { key, ...landing(routes, url) };
    const at = kind === 'back' ? model.at : model.at + 1;
    const entries = [
      ...model.entries.slice(0, at),
      entry,
      ...model.entries.slice(at),
    ];
    return {
      entries,
      at,
      next: after(key, model.next),
      move: {
        kind,
        from: kind === 'back' ? model.at + 1 : model.at,
        resetScroll: true,
      },
      data: pruned(model.data, entries, at),
    };
  };

  const navigationOf = (self: RouterSelf): Navigation['Service'] => {
    const move = (to: AnyRoute, options: MoveOptions, replace: boolean) =>
      Effect.gen(function* () {
        const url = routes.path(
          to as never,
          options.hash === undefined ? {} : { hash: options.hash },
        );
        if (!(yield* attempted({ url, kind: replace ? 'replace' : 'push' })))
          return;
        saveScroll(current((yield* self.get).model).key);
        yield* self.send({
          _tag: 'Pushed',
          url,
          replace,
          ...(options.resetScroll === false ? { resetScroll: false } : {}),
        });
      });
    const go = (by: number) => Effect.asVoid(self.send({ _tag: 'Went', by }));
    return {
      push: (to, options = {}) => move(to, options, false),
      replace: (to, options = {}) => move(to, options, true),
      back: go(-1),
      forward: go(1),
      go,
      preload: (to) =>
        Effect.gen(function* () {
          const { model } = yield* self.get;
          const data = yield* staticData;
          for (const url of urlsOf(to))
            if (!(url in model.data)) data.preload(url);
          yield* Effect.promise(() => parts.preload(to).catch(() => {}));
        }),
    };
  };

  const followUrl = (self: RouterSelf) =>
    Effect.gen(function* () {
      const found = yield* Effect.serviceOption(Adapter);
      if (Option.isNone(found)) return;
      const adapter = found.value;
      let first = true;
      let skip = false;
      let shown = adapter.index();
      const showing = (model: RouterModel) => {
        const entry = current(model);
        return adapter.url() === entry.url && adapter.key() === entry.key;
      };
      const write = (model: RouterModel) => {
        const entry = current(model);
        const before = model.entries[model.at - 1];
        if (!showing(model)) {
          if (
            !first &&
            model.move.kind === 'push' &&
            before &&
            adapter.key() === before.key
          )
            adapter.push(entry.url, entry.key);
          else adapter.replace(entry.url, entry.key);
        }
        first = false;
        shown = adapter.index();
      };
      const arrived = Effect.gen(function* () {
        const { model } = yield* self.get;
        if (showing(model)) {
          shown = adapter.index();
          return;
        }
        const url = adapter.url();
        const key = adapter.key();
        const delta = adapter.index() - shown;
        const known = model.entries.findIndex(
          (entry) => entry.key === key && entry.url === url,
        );
        const kind: 'back' | 'forward' =
          known >= 0
            ? known < model.at
              ? 'back'
              : 'forward'
            : delta < 0
              ? 'back'
              : 'forward';
        const by = skip ? undefined : blockerFor({ url, kind });
        skip = false;
        if (by && delta !== 0) {
          adapter.go(-delta);
          hold(by, { url, kind }, () => {
            skip = true;
            adapter.go(delta);
          });
          return;
        }
        saveScroll(current(model).key);
        yield* self.send({ _tag: 'Arrived', url, key, kind });
      });
      const changes = yield* self.changes;
      const moves = yield* Queue.unbounded<void>();
      yield* Effect.acquireRelease(
        Effect.sync(() =>
          adapter.listen(() => void Queue.offerUnsafe(moves, undefined)),
        ),
        (stop) => Effect.sync(stop),
      );
      yield* Effect.all(
        [
          Effect.forever(
            Effect.map(Queue.take(changes), ({ model }) => write(model)),
          ),
          Effect.forever(Effect.andThen(Queue.take(moves), arrived)),
        ],
        { concurrency: 'unbounded', discard: true },
      );
    });

  const Router = Actor.define('Router', {
    description: "The app's history and the Static Data of the Routes in it.",
    input: {
      url: Schema.String,
      key: Schema.optionalKey(Schema.String),
      data: Schema.optionalKey(Schema.Record(Schema.String, Schema.Json)),
    },
    model: {
      entries: Schema.Array(
        EntrySchema(
          routes.schema as unknown as Schema.Codec<AnyRoute, RouteEncoded>,
        ),
      ),
      at: Schema.Number,
      next: Schema.Number,
      move: MoveSchema,
      data: Schema.Record(Schema.String, LoadedSchema),
    },
    message: {
      Pushed: {
        url: Schema.String,
        replace: Schema.Boolean,
        resetScroll: Schema.optionalKey(Schema.Boolean),
      },
      Arrived: {
        url: Schema.String,
        key: Schema.NullOr(Schema.String),
        kind: Schema.optionalKey(Schema.Literals(['back', 'forward'])),
      },
      Went: { by: Schema.Number },
      Loaded: { url: Schema.String, value: Schema.Json },
      NotLoaded: { url: Schema.String, message: Schema.String },
      Retried: { url: Schema.String },
      Preloading: { urls: Schema.Array(Schema.String) },
    },
  });

  return Router.build({
    init: ({ url, key = '0', data = {} }) => {
      const entries = [{ key, ...landing(routes, url) }];
      const keep = near(entries, 0);
      return {
        model: {
          entries,
          at: 0,
          next: after(key, 1),
          move: { kind: 'load', from: null, resetScroll: true },
          data: Object.fromEntries(
            Object.entries(data).flatMap(([file, value]) =>
              keep.has(file) ? [[file, { _tag: 'Ready', value } as const]] : [],
            ),
          ),
        },
      };
    },
    children: {
      app: Actor.child(parts.app, {
        props: ({ model }) => ({ route: nodeOf(model as RouterModel) }),
      }),
    },
    provides: {
      capabilities: [Navigation],
      layer: (self) =>
        Layer.succeed(Navigation, navigationOf(self as unknown as RouterSelf)),
    },
    on: {
      Pushed: ({ url, replace, resetScroll }, { model }) => ({
        model: pushed(model as RouterModel, url, replace, resetScroll),
      }),
      Arrived: ({ url, key, kind }, held) => {
        const model = held.model as RouterModel;
        const known = model.entries.findIndex(
          (entry) => entry.key === key && entry.url === url,
        );
        if (known === model.at) return {};
        if (known < 0)
          return {
            model:
              key === null || kind === undefined
                ? pushed(model, url, false)
                : adopted(model, url, key, kind),
          };
        return {
          model: {
            at: known,
            move: {
              kind: known < model.at ? 'back' : 'forward',
              from: model.at,
              resetScroll: true,
            },
            data: pruned(model.data, model.entries, known),
          },
        };
      },
      Went: ({ by }, { model }) => {
        const to = model.entries[model.at + by];
        if (by === 0 || !to) return {};
        return {
          command: going({
            by,
            url: to.url,
            key: to.key,
            from: current(model as RouterModel).key,
          }),
        };
      },
      Loaded: ({ url, value }, { model }) =>
        near(model.entries, model.at).has(url)
          ? {
              model: {
                data: { ...model.data, [url]: { _tag: 'Ready', value } },
              },
            }
          : {},
      NotLoaded: ({ url, message }, { model }) =>
        near(model.entries, model.at).has(url)
          ? {
              model: {
                data: { ...model.data, [url]: { _tag: 'Failed', message } },
              },
            }
          : {},
      Retried: ({ url }, { model }) => {
        if (model.data[url]?._tag !== 'Failed') return {};
        const { [url]: _failed, ...data } = model.data;
        return { model: { data } };
      },
      Preloading: ({ urls }, { model }) => {
        const absent = urls.filter((url) => !(url in model.data));
        return absent.length > 0
          ? { command: preloading({ urls: absent }) }
          : {};
      },
    },
    workers: {
      url: { run: (self) => followUrl(self as unknown as RouterSelf) },
      load: {
        each: ({ model }) => missing(model as RouterModel),
        run: (self, url) =>
          Effect.gen(function* () {
            const data = yield* staticData;
            const exit = yield* Effect.exit(data.get(url));
            yield* self.send(
              Exit.isSuccess(exit)
                ? { _tag: 'Loaded', url, value: exit.value as Schema.Json }
                : {
                    _tag: 'NotLoaded',
                    url,
                    message:
                      exit.cause.reasons
                        .map((reason) =>
                          reason._tag === 'Fail'
                            ? reason.error.message
                            : String(reason),
                        )
                        .join('; ') || 'not loaded',
                  },
            );
          }),
      },
    },
  });
};

export type RouterActor = ReturnType<typeof routerOf>;
