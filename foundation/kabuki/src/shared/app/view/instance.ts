import type {
  ActorOf,
  AnyActor,
  ChildAs,
  Defined,
  KidsIn,
  LiveInstance,
  Only,
  Path,
  Tagged,
  Types,
} from '../../../core/index.ts';

/**
 * One Instance in the tree, to draw: the live Instance itself, as a parent
 * View finds it in its `children`.
 */
export type Handle<A> = LiveInstance<A>;

/**
 * What a View draws one Instance from, narrowed by its current State: `_tag`
 * repeats the State's tag at the top so a `switch` on it narrows `state` and
 * `children` together.
 *
 * Its data is each entry as its status and value. `Own` is what the renderer
 * hands a View besides.
 */
export type ViewProps<A, Own = {}> = {
  [T in Types<A>['state']['_tag']]: {
    readonly _tag: T;
    readonly path: Path<A>;
    readonly model: Types<A>['model'];
    readonly state: Only<Types<A>['state'], T>;
    /** What its parent hands it now. */
    readonly props: Types<A>['props'];
    /** Each data entry, as its status and value. */
    readonly data: Types<A>['data'];
    /** Its Children, as live Instances: hand each to its own View. */
    readonly children: {
      readonly [K in keyof KidsIn<A, T>]: ChildAs<
        KidsIn<A, T>[K],
        Handle<ActorOf<KidsIn<A, T>[K]>>
      >;
    };
    readonly send: (message: Types<A>['message']) => void;
  } & Own;
}[Types<A>['state']['_tag']];

/**
 * What a View draws from, typed from the Actor's Shape alone, `typeof
 * FolderViewerShape`: `ViewProps` without its Children and Path, which only
 * the built Actor knows.
 *
 * For a component the View renders and hands each Child's View to as a prop of
 * its own. `Own` is what the renderer hands a View besides.
 */
export type ViewPropsOf<S, Own = {}> =
  S extends Defined<
    any,
    any,
    infer Props,
    infer Model,
    infer State,
    infer Msg,
    any,
    any,
    any,
    infer D
  >
    ? {
        [T in State['_tag']]: {
          readonly _tag: T;
          readonly model: Model;
          readonly state: Only<State, T>;
          /** What its parent hands it now. */
          readonly props: Props;
          /** Each data entry, as its status and value. */
          readonly data: D;
          readonly send: (message: Msg) => void;
        } & Own;
      }[State['_tag']]
    : never;

export type Drawable = ViewProps<AnyActor>;

export interface Held {
  readonly path: Path;
  readonly model: unknown;
  readonly state: Tagged;
  readonly props: unknown;
  readonly data: unknown;
  readonly children: object;
  readonly stopped: boolean;
  readonly parent?: { readonly stopped: boolean } | undefined;
  send(message: Tagged, from?: unknown): unknown;
  subscribe(listener: () => void): () => void;
}

export interface Watched extends Held {
  deliver(message: Tagged, from: unknown): unknown;
  watch(watcher: Watcher): void;
  unwatch(watcher: Watcher): void;
}

interface Watcher {
  changed(): void;
}

interface Kept {
  readonly key: number;
  readonly send: (message: Tagged) => void;
  drawn?: Drawable;
}

const kept = new WeakMap<object, Kept>();
let made = 0;

const keptOf = (instance: Held): Kept => {
  let found = kept.get(instance);
  if (!found) {
    found = {
      key: made++,
      send: (message) =>
        void instance.send(message, { kind: 'view', instance: instance.path }),
    };
    kept.set(instance, found);
  }
  return found;
};

export const matchesView = (was: Drawable, instance: Held) =>
  was.model === instance.model &&
  was.state === instance.state &&
  was.props === instance.props &&
  was.data === instance.data &&
  was.children === instance.children;

export const drawnOf = (instance: Held): Drawable => {
  const mine = keptOf(instance);
  const was = mine.drawn;
  if (was && (instance.stopped || matchesView(was, instance))) return was;
  const { model, state, props, data, children } = instance;
  return (mine.drawn = {
    _tag: state._tag,
    path: instance.path,
    model,
    state,
    props,
    data,
    children,
    send: mine.send,
  } as Drawable);
};

export const keyOf = (instance: Held): number => keptOf(instance).key;

export const viewSend = (instance: Held) => keptOf(instance).send;

export const cachedSend = (instance: Held) => kept.get(instance)?.send;
