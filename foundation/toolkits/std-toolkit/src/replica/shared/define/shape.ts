import type {
  Collection,
  InitialQueryBuilder,
  QueryBuilder,
} from '@tanstack/db';
import type { Context, Effect, Schema, Stream } from 'effect';
import type { Entity, EntityMeta } from '../../../core/index.js';
import type { AnyEntityESchema } from '../../../eschema/index.js';

/** An Entity as the Backend sends it: its value in encoded form. */
export type Wire = Entity<unknown>;

/** A Key is written as text: an Instance and its database are named by it. */
export type KeySchema<K> = Schema.Codec<K, string, never, never>;

export type Pulled<State> = {
  readonly entities: ReadonlyArray<Wire>;
  readonly state: State;
};

/**
 * How one scope of a Collection, all of it or one Window, reads the Backend
 * for one Key, resuming from its saved cursor.
 *
 * It yields Entities in the encoded form the Backend sends; it never touches
 * the Store.
 */
export interface Strategy<K, State = any, R = never> {
  readonly name: string;
  /** The cursor's Schema; a saved cursor that no longer fits starts over from `initial`. */
  readonly state: Schema.Codec<State, unknown, never, never>;
  readonly initial: State;
  readonly run: (context: {
    readonly key: K;
    readonly state: State;
  }) => Stream.Stream<Pulled<State>, unknown, R>;
}

export type WindowField<S extends AnyEntityESchema> = {
  [F in keyof S['Type'] & string]: S['Type'][F] extends string | number
    ? F
    : never;
}[keyof S['Type'] & string];

export interface CollectionOptions {
  readonly schema: AnyEntityESchema;
  readonly by?: string;
  readonly sync?:
    | Strategy<any, any, any>
    | ((value: any) => Strategy<any, any, any>);
}

export type CollectionsOptions = Readonly<Record<string, CollectionOptions>>;

export type CheckedCollections<K, C> = {
  readonly [N in keyof C]: C[N] extends {
    readonly schema: infer S extends AnyEntityESchema;
    readonly by: infer B extends string;
  }
    ? {
        readonly schema: S;
        readonly by: B & WindowField<S>;
        readonly sync?: (
          value: S['Type'][B & keyof S['Type']],
        ) => Strategy<K, any, any>;
      }
    : C[N] extends {
          readonly schema: infer S extends AnyEntityESchema;
          readonly by?: undefined;
        }
      ? {
          readonly schema: S;
          readonly by?: undefined;
          readonly sync?: Strategy<K, any, any>;
        }
      : CollectionOptions;
};

type StrategyNeeds<S> = S extends Strategy<any, any, infer R> ? R : never;

/** What the Strategies of a Replica's Collections need from the app. */
export type CollectionNeeds<C> = {
  [N in keyof C]: C[N] extends { readonly sync: infer S }
    ? S extends (value: any) => infer T
      ? StrategyNeeds<T>
      : StrategyNeeds<S>
    : never;
}[keyof C];

/**
 * One row of a Collection: the Entity's latest value, its meta under `_meta`.
 *
 * An Optimistic Change has no `_meta` until it is confirmed.
 */
export type Row<S extends AnyEntityESchema> = S['Type'] & {
  readonly _meta?: EntityMeta;
};

/** An Instance's TanStack DB Collections, by name, as `at` gives them. */
export type Collections<C> = {
  readonly [N in keyof C]: C[N] extends {
    readonly schema: infer S extends AnyEntityESchema;
  }
    ? Collection<Row<S>, string>
    : never;
};

/** The Identifier a Replica's Capability is required as: one per Replica name. */
export interface ReplicaId<Name extends string> {
  readonly '~replica': Name;
}

export interface Bound {
  readonly at: (keyText: string) => object;
}

export interface Binding {
  readonly current: Bound | null;
  readonly push: (bound: Bound) => () => void;
}

type KeyArgs<K> = [K] extends [void] ? [] : [key: K];

/**
 * A Replica: what `Replica.make` gives.
 *
 * It is a Capability, so an Actor writes `requires: [Pocket]`, and `at` gives
 * an Instance's Collections.
 */
export interface Replica<
  Name extends string = string,
  K = any,
  C = CollectionsOptions,
  R = any,
> extends Context.Key<ReplicaId<Name>, Bound> {
  readonly name: Name;
  readonly options: {
    readonly key?: KeySchema<K>;
    readonly gate?: (input: {
      readonly key: K;
    }) => Stream.Stream<boolean, never, R>;
    readonly collections: C;
  };
  /** How long an Instance or a Window runs on once nothing uses it, in milliseconds. */
  readonly gcTime: number;
  /** The Key as text: `''` with no Key. */
  readonly keyText: (key: K) => string;
  /** The Key back from its text. */
  readonly keyOf: (text: string) => K;
  /** The Instance's name for a Key: `pocket·acct-42`, or `pocket` with no Key. */
  readonly instanceName: (key: K) => string;
  /** The TanStack DB Collections of the Instance of a Key, made on first use. */
  readonly at: (...key: KeyArgs<K>) => Collections<C>;
  /**
   * Its bindings, one per `Replicas.layer` alive, oldest first: `at` uses
   * the newest, and one that goes gives way to the one before it.
   */
  readonly binding: Binding;
  /** What its Gate and Strategies need from the app: a type only. */
  readonly '~needs'?: R;
}

export type AnyReplica = Replica<string, any, any, any>;

export type Uses = ReadonlyArray<AnyReplica>;

export type IdsOf<U extends Uses> = U[number] extends infer X
  ? X extends Context.Key<infer I, any>
    ? I
    : never
  : never;

export type NeedsOf<U extends Uses> = U[number] extends infer X
  ? X extends { readonly '~needs'?: infer R }
    ? R
    : never
  : never;

export interface ReadOptions<
  U extends Uses,
  A,
  TQuery extends QueryBuilder<any>,
  Row = unknown,
> {
  readonly uses: U;
  readonly args: Schema.Codec<A, unknown, never, never>;
  readonly query: (args: A) => (q: InitialQueryBuilder) => TQuery;
  readonly row?: Schema.Codec<Row, unknown, never, never>;
}

export interface MutationOptions<
  U extends Uses,
  Args,
  A extends ReadonlyArray<Wire>,
  E,
  R,
> {
  readonly uses: U;
  readonly optimistic?: (args: Args) => void;
  readonly run: (args: Args) => Effect.Effect<A, E, R>;
  readonly into?: (args: Args) => ReadonlyArray<object>;
}
