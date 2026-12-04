import type {
  Collection,
  InitialQueryBuilder,
  QueryBuilder,
} from '@tanstack/db';
import type { Context, Effect, Schema, Stream } from 'effect';
import type { Entity, EntityMeta } from '../../../core/index.js';
import type { AnyEntityESchema } from '../../../eschema/index.js';

/*
 * The words a Replica is written in. Nothing here runs: these are the types
 * `Replica.make`, `Replica.read` and `Replica.mutation` take and give.
 */

/** An Entity as the Backend sends it: its value in encoded form. */
export type Wire = Entity<unknown>;

/** A Key is written as text: an Instance and its database are named by it. */
export type KeySchema<K> = Schema.Codec<K, string, never, never>;

/**
 * One yield of a Strategy: what it read, and the cursor that follows it. Its
 * first yield is its first answer from the Backend, so one with nothing new
 * yields no Entities rather than nothing.
 */
export type Pulled<State> = {
  readonly entities: ReadonlyArray<Wire>;
  readonly state: State;
};

/**
 * How one scope of a Collection, all of it or one Window, reads the Backend
 * for one Key, resuming from its saved cursor. It yields Entities in the
 * encoded form the Backend sends; it never touches the Store.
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

/** A field a Collection opens Windows on: a top-level field that reads a string or number. */
export type WindowField<S extends AnyEntityESchema> = {
  [F in keyof S['Type'] & string]: S['Type'][F] extends string | number
    ? F
    : never;
}[keyof S['Type'] & string];

/** One Collection as `Replica.make` takes it, before its types are checked. */
export interface CollectionOptions {
  readonly schema: AnyEntityESchema;
  /** The field its Windows are opened on: one Window per value. */
  readonly by?: string;
  /** A Strategy for all of it, or, with `by`, one per Window's value. None: its rows are local. */
  readonly sync?:
    | Strategy<any, any, any>
    | ((value: any) => Strategy<any, any, any>);
}

export type CollectionsOptions = Readonly<Record<string, CollectionOptions>>;

/**
 * Each Collection as it must be written: `by` a field that reads a string or
 * number, and `sync` one Strategy, or with `by` one per value of that field.
 */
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
 * One row of a Collection: the Entity's latest value, its meta under
 * `_meta`. An Optimistic Change has no `_meta` until it is confirmed.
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

/** What binding a Replica gives it: its Instances, made on first use. */
export interface Bound {
  /** The Collections of the Instance of a Key, given as text. */
  readonly at: (keyText: string) => object;
}

/** Where a Replica's bindings live while `Replicas.layer` holds them. */
export interface Binding {
  /** The newest binding alive, which `at` uses; `null` while none is. */
  readonly current: Bound | null;
  /** Adds a binding on top; gives a function that takes it away again. */
  readonly push: (bound: Bound) => () => void;
}

type KeyArgs<K> = [K] extends [void] ? [] : [key: K];

/**
 * A Replica: what `Replica.make` gives. It is a Capability, so an Actor
 * writes `requires: [Pocket]`, and `at` gives an Instance's Collections.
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

/** The Replicas a Read or a Mutation uses. */
export type Uses = ReadonlyArray<AnyReplica>;

/** The Capabilities a list of Replicas is required as. */
export type IdsOf<U extends Uses> = U[number] extends infer X
  ? X extends Context.Key<infer I, any>
    ? I
    : never
  : never;

/** What a list of Replicas needs from the app. */
export type NeedsOf<U extends Uses> = U[number] extends infer X
  ? X extends { readonly '~needs'?: infer R }
    ? R
    : never
  : never;

/** What `Replica.read` takes, besides its name. */
export interface ReadOptions<
  U extends Uses,
  A,
  TQuery extends QueryBuilder<any>,
  Row = unknown,
> {
  /** The Replicas its query reads: an Actor reading it must require them. */
  readonly uses: U;
  readonly args: Schema.Codec<A, unknown, never, never>;
  /** A TanStack DB query over the Collections `at` gives. */
  readonly query: (args: A) => (q: InitialQueryBuilder) => TQuery;
  /**
   * How each row is saved in a Snapshot. `Schema.Unknown` unless given, so
   * rows must then be JSON-safe.
   */
  readonly row?: Schema.Codec<Row, unknown, never, never>;
}

/** What `Replica.mutation` takes, besides its name. */
export interface MutationOptions<
  U extends Uses,
  Args,
  A extends ReadonlyArray<Wire>,
  E,
  R,
> {
  /** The Replicas it writes. */
  readonly uses: U;
  /** Optimistic Changes to Collections `at` gives, made at once. */
  readonly optimistic?: (args: Args) => void;
  /** The write: it answers the Entities the Backend kept, in encoded form. */
  readonly run: (args: Args) => Effect.Effect<A, E, R>;
  /**
   * The Instances what `run` answers is kept in, as `at` gives them; the
   * ones `optimistic` changed unless given.
   */
  readonly into?: (args: Args) => ReadonlyArray<object>;
}
