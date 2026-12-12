import { createContext, memo, use, useRef, useSyncExternalStore } from 'react';
import type { CSSProperties, ReactNode, Ref } from 'react';
import type {
  ActorOf,
  AnyActor,
  ChildAs,
  KidsIn,
  Only,
  Types,
  Address,
} from '../../core/index.ts';

/**
 * One Instance in the tree, to draw: its Address and, for a keyed Child, its
 * key.
 *
 * Never changes.
 */
export interface Handle<A> {
  readonly address: Address<A>;
  readonly key?: string;
}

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
    readonly address: Address<A>;
    readonly model: Types<A>['model'];
    readonly state: Only<Types<A>['state'], T>;
    /** What its parent hands it now. */
    readonly props: Types<A>['props'];
    /** Each data entry, as its status and value. */
    readonly data: Types<A>['data'];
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

export interface DrawnApp {
  readonly subscribe: (listener: () => void) => () => void;
  readonly subscribeAt: (
    address: Address<any>,
  ) => (listener: () => void) => () => void;
  readonly instance: (address: Address<any>) => Drawable | undefined;
  readonly served: (address: Address<any>) => Drawable | undefined;
  readonly live: () => boolean;
}

export const AppContext = createContext<DrawnApp | undefined>(undefined);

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
    const drawn = use(AppContext);
    if (!drawn)
      throw new Error(
        `[@kestack/kabuki] ${actor.name}View is drawn outside its app`,
      );
    const live = useSyncExternalStore(
      drawn.subscribeAt(instance.address),
      () => drawn.instance(instance.address),
      () => drawn.served(instance.address),
    );
    const last = useRef(live);
    if (live) last.current = live;
    const self = live ?? last.current;
    if (!self) return null;
    return draw({
      ...self,
      root: { ref: ref as Ref<never>, style },
    } as ViewProps<A>);
  };
  const View = memo(
    (given: Given & { readonly key?: never }) => (
      <Drawn key={given.instance.address} {...given} />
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
