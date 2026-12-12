import type {
  ActorOf,
  AnyActor,
  KidsIn,
  Only,
  Tagged,
  Types,
  ValueOf,
} from '../../actor/index.ts';
import type { Address } from './address/index.ts';

/**
 * One running Actor in the tree, as data, typed by its Actor and narrowed by
 * its State: `_tag` repeats the State's tag at the top, so a check on it
 * narrows `state` and `children` together.
 *
 * Each Child is its own Actor's Instance, one, or a list for an `each`; one
 * there only `while` a test holds may be absent. Of no Actor in particular, it
 * is any Actor's, untyped: what tools read.
 */
export type Instance<A = AnyActor> = Known<A> extends true ? Typed<A> : Untyped;

interface Untyped {
  /** Its State's tag. */
  readonly _tag: string;
  readonly address: Address;
  /** Its key, if it is held under one. */
  readonly key?: string;
  /** Its Actor's name. */
  readonly actor: string;
  readonly state: Tagged;
  readonly model: unknown;
  /** What its parent hands it now, if its Actor declares Props. */
  readonly props?: unknown;
  /**
   * Each data entry a value was set for: the last value, and the key its args
   * gave when it was set.
   */
  readonly data?: { readonly [name: string]: Kept | undefined };
  /** A fixed Child by its slot; the Children of an `each` by their slot, in the order of their keys. */
  readonly children: Readonly<Record<string, Untyped | ReadonlyArray<Untyped>>>;
  /** How many times this Instance has Invoked each slot and key, for the next Address. */
  readonly invoked: Readonly<Record<string, number>>;
}

type Typed<A> = {
  [T in Types<A>['state']['_tag']]: {
    readonly _tag: T;
    readonly address: Address<A>;
    readonly key?: string;
    readonly actor: NameOf<A>;
    readonly state: Only<Types<A>['state'], T>;
    readonly model: Types<A>['model'];
    readonly props?: PropsOf<A>;
    readonly data?: KeptOf<A>;
    readonly children: ChildrenOf<KidsIn<A, T>>;
    readonly invoked: Readonly<Record<string, number>>;
  };
}[Types<A>['state']['_tag']];

type Known<A> = A extends { readonly name: infer N }
  ? string extends N
    ? false
    : true
  : false;

type NameOf<A> = A extends { readonly name: infer N extends string }
  ? N
  : string;

type PropsOf<A> = [Types<A>['props']] extends [void]
  ? never
  : Types<A>['props'];

/** One data entry as a Snapshot keeps it: the last value set, and the key its args gave when it was set. */
export interface Kept<A = unknown> {
  readonly key: string;
  readonly value: A;
}

type KeptOf<A> = {
  readonly [K in keyof Types<A>['data']]?: Kept<ValueOf<Types<A>['data'][K]>>;
};

type Maybe<K> = {
  [S in keyof K]: K[S] extends { readonly while: Function } ? S : never;
}[keyof K];

type ChildIn<C> = C extends { readonly each: Function }
  ? ReadonlyArray<Instance<ActorOf<C>> & { readonly key: string }>
  : Instance<ActorOf<C>>;

type ChildrenOf<K> = Flat<
  { readonly [S in Exclude<keyof K, Maybe<K>>]: ChildIn<K[S]> } & {
    readonly [S in Maybe<K>]?: ChildIn<K[S]>;
  }
>;

type Flat<T> = { [K in keyof T]: T[K] };

export interface Snapshot<A = AnyActor> {
  readonly root: Instance<A>;
  /** The app's Time, in milliseconds: the Time of the last entry played, 0 right after init. */
  readonly at: number;
}
