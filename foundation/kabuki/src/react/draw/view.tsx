import { createContext, memo, useSyncExternalStore } from 'react';
import type { CSSProperties, ReactNode, Ref } from 'react';
import type {
  ActorOf,
  AnyActor,
  ChildAs,
  KidsIn,
  LiveInstance,
  Only,
  Path,
  Runtime,
  Tagged,
  Types,
} from '../../core/index.ts';

/**
 * One Instance in the tree, to draw: the live Instance itself, as a parent
 * View finds it in its `children`.
 */
export type Handle<A> = LiveInstance<A>;

/**
 * What a parent may hand the root element of a View: the `ref` and `style`
 * Framer Motion animates through.
 *
 * Typed so it spreads on any element.
 */
export interface Root {
  readonly ref: Ref<never> | undefined;
  readonly style: CSSProperties | undefined;
}

/**
 * What a View draws one Instance from, narrowed by its current State: `_tag`
 * repeats the State's tag at the top so a `switch` on it narrows `state` and
 * `children` together.
 *
 * Its data is each entry as its status and value.
 */
export type ViewProps<A> = {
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
    /** Spread on the element the View draws as its root: `<li {...root}>`. */
    readonly root: Root;
  };
}[Types<A>['state']['_tag']];

export type Drawable = Omit<ViewProps<AnyActor>, 'root'>;

/** The app a View is drawn in: the Runtime, and whether it is drawn as it is now. */
export interface Drawing {
  readonly runtime: Runtime<any>;
  /** Whether it is the app as it is now, not a past Snapshot. */
  readonly live: boolean;
}

export const AppContext = createContext<Drawing | undefined>(undefined);

/**
 * A View: a React component drawing one Instance of its Actor.
 *
 * A parent View hands it only where to draw: the Instance, and the `ref` and
 * `style` to animate it by. Data from the parent is its Props, which the parent
 * Actor hands it, so Update and Workers see it too.
 */
export type ViewOf<A> = ((props: {
  readonly instance: Handle<A>;
  readonly ref?: Ref<Element> | undefined;
  readonly style?: CSSProperties | undefined;
}) => ReactNode) & {
  /** The Actor it draws. */
  readonly actor: A;
  /**
   * The Input its app starts from, as the root of `View.app`, unless the
   * app is given its own: a routed root starts at the browser's URL.
   */
  readonly input?: () => unknown;
};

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

const drawn = new WeakMap<object, Drawable>();
const sends = new WeakMap<object, (message: Tagged) => void>();

const sendOf = (instance: Held) => {
  let send = sends.get(instance);
  if (!send)
    sends.set(
      instance,
      (send = (message) =>
        void instance.send(message, { kind: 'view', instance: instance.path })),
    );
  return send;
};

export const drawnOf = (instance: Held): Drawable => {
  const was = drawn.get(instance);
  if (was && instance.stopped) return was;
  const { model, state, props, data, children } = instance;
  if (
    was &&
    was.model === model &&
    was.state === state &&
    was.props === props &&
    was.data === data &&
    was.children === children
  )
    return was;
  const next = {
    _tag: state._tag,
    path: instance.path,
    model,
    state,
    props,
    data,
    children,
    send: sendOf(instance),
  } as Drawable;
  drawn.set(instance, next);
  return next;
};

const ids = new WeakMap<object, string>();
let made = 0;

export const keyOf = (instance: object): string => {
  let id = ids.get(instance);
  if (id === undefined) ids.set(instance, (id = `${made++}`));
  return id;
};

/**
 * How one Actor is drawn: one function of its Instance.
 *
 * It draws again only when its own Instance's Model, State, Props, data or set
 * of Children changes, or the parent hands it a new `ref` or `style`, never
 * because a descendant did. Once the Instance stops it keeps drawing its last
 * data, so an exit animation has something to show.
 */
export const make = <A extends AnyActor>(
  actor: A,
  draw: (self: ViewProps<A>) => ReactNode,
): ViewOf<A> => {
  type Given = Parameters<ViewOf<A>>[0];
  const Drawn = ({ instance, ref, style }: Given) => {
    const held = instance as unknown as Held;
    const read = () => drawnOf(held);
    const self = useSyncExternalStore(held.subscribe, read, read);
    return draw({
      ...self,
      root: { ref: ref as Ref<never>, style },
    } as ViewProps<A>);
  };
  const View = memo(
    (given: Given & { readonly key?: never }) => (
      <Drawn key={keyOf(given.instance)} {...given} />
    ),
    same,
  );
  Object.defineProperties(View, {
    actor: { value: actor, enumerable: true },
    displayName: { get: () => `${actor.name}View`, configurable: true },
  });
  return View as unknown as ViewOf<A>;
};

type Shown = Readonly<Record<string, unknown>>;

const same = (a: Shown, b: Shown): boolean => {
  const keys = Object.keys(b);
  if (keys.length !== Object.keys(a).length) return false;
  return keys.every(
    (key) =>
      Object.is(a[key], b[key]) ||
      (key === 'style' && sameValues(a[key] as Shown, b[key] as Shown)),
  );
};

const sameValues = (a: Shown | undefined, b: Shown | undefined) =>
  a !== undefined && b !== undefined && same(a, b);
