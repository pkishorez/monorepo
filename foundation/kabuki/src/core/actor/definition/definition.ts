import type { Context, Schema } from 'effect';

export type Tagged = { readonly _tag: string };

/** The one State of an Actor declared without States. */
export type Single = { readonly _tag: 'Single' };

export type AnyKey = Context.Key<any, any>;
export type Requires = ReadonlyArray<AnyKey>;

export type IdsOf<R extends Requires> = R[number] extends infer K
  ? K extends Context.Key<infer I, any>
    ? I
    : never
  : never;

export type Only<U, T> = Extract<U, { readonly _tag: T }>;

/**
 * What an Instance holds at one moment: its own Model and State, the Props
 * its parent hands it, and its data, each entry read as a `DataEntry`.
 */
export type Held<Model, State, Props = void, D = {}> = {
  readonly model: Model;
  readonly state: State;
  /**
   * What the parent hands it now.
   *
   * Read only: a change runs none of its rules.
   */
  readonly props: Props;
  /** What it reads from outside, by entry: each worked out as its status and value, never kept as such. */
  readonly data: D;
};

/**
 * One data entry as an Instance reads it, worked out from the value kept
 * and the key its args give now: `initial`, holding the Shape's `initial`
 * or `null`, until a value is set; `changing`, holding the value set for
 * another key, once the args change; `ready`, holding the value set for the
 * key the args give now.
 */
export type DataEntry<A, I = null> =
  | { readonly status: 'initial'; readonly value: I }
  | { readonly status: 'changing' | 'ready'; readonly value: A };

export type AnyHeld = Held<
  unknown,
  Tagged,
  unknown,
  Readonly<Record<string, DataEntry<unknown, unknown>>>
>;

export type Own = Omit<AnyHeld, 'data'>;

export interface OperationSchemas {
  readonly args?: Schema.Top;
  readonly result?: Schema.Top;
  readonly stream?: Schema.Top;
  readonly error?: Schema.Top;
}

export const heldFor = (
  held: AnyHeld,
  { rows }: Listed,
  index: number,
): AnyHeld & { readonly row?: unknown } =>
  rows ? { ...held, row: rows[index] } : held;

export const RUN: unique symbol = Symbol.for('@kestack/kabuki/Command/run');

export type Check = (
  value: unknown,
  what: string | (() => string),
  before?: unknown,
) => void;

export interface Encoding {
  readonly encode: (value: unknown) => unknown;
  readonly decode: (value: unknown) => unknown;
}

export interface Listed {
  /** `''` for the one unkeyed Instance of a slot that is not `each`. */
  readonly keys: ReadonlyArray<string>;
  /** The rows `each` gave, in the order of their keys; none when it gave the keys alone. */
  readonly rows?: ReadonlyArray<unknown>;
}

export interface SlotDefinition {
  readonly definition: ActorDefinition;
  /**
   * `always` is held as one Instance; `while`, as one or none; `each`, as a
   * list in the order of its keys.
   */
  readonly kind: 'always' | 'while' | 'each';
  /** Whether its one Instance is held under a key, and Invoked again when it changes. */
  readonly keyed: boolean;
  /** The Instances its Condition names for this data: `before` itself when its rows are the same list. */
  readonly lists: (held: AnyHeld, before?: Listed) => Listed;
  /** The Input of a new Instance with this key; read once, as it is Invoked. */
  readonly input: (held: AnyHeld, key: string) => unknown;
  /** The Props of the Instance with this key, worked out again after each of the parent's Updates. */
  readonly props: (held: AnyHeld, key: string) => unknown;
  /** Whether it hands Props: without, a Child kept under the same keys needs nothing worked out again. */
  readonly handsProps: boolean;
  /** By the tag of what the Child Emits, the parent's Message it becomes, given the Child's key. */
  readonly emits: Readonly<
    Record<string, ((event: Tagged, key: string) => Tagged) | undefined>
  >;
}

export interface WorkerDefinition {
  /** `state` for a Worker that runs always in its State's block. */
  readonly kind: 'instance' | 'state' | 'while' | 'each';
  /** The State whose block it is written in; none for a top-level Worker. */
  readonly state?: string;
  /** The keys the Condition names for this data; `''` for the one Worker of the other kinds. */
  readonly keys: (held: AnyHeld) => ReadonlyArray<string>;
  readonly run: Function;
}

export interface DataSchemas {
  readonly schema: Schema.Top;
  /** What it holds before a value is set; `null` when `define` gives none. */
  readonly initial?: unknown;
}

export interface DataDefinition {
  readonly schema: Schema.Top;
  /** What it holds before a value is set: the Shape's `initial`, or `null`. */
  readonly initial: unknown;
  /** The args the read is given, from the Instance's own data; none for a read keyed `''`. */
  readonly args?: (own: Own) => unknown;
  readonly read: Function;
  /** Throws unless a value set matches its Schema. */
  readonly check: Check;
  /** Its value to its Schema's encoded side and back, for a saved Snapshot or a log. */
  readonly encoding: Encoding;
}

export interface OperationDefinition {
  readonly run: Function;
  /** Whether it answers with a stream of values, not one. */
  readonly stream: boolean;
  /** Whether omitted `args` default to `{}` because `args` is a struct Schema. */
  readonly objectArgs: boolean;
  /** Throw unless the args, the answer or a value of its stream, or the failure, match what `define` declares. */
  readonly check: {
    readonly args: Check;
    readonly result: Check;
    readonly error: Check;
  };
}

export interface ProvideDefinition {
  readonly capabilities: Requires;
  readonly layer: Function;
}

export interface ActorDefinition {
  readonly name: string;
  /** What the Actor is about, as `define` was given it. */
  readonly description?: string;
  /** Every State it can be in, by tag: the ones its State Schema names. */
  readonly states: ReadonlyArray<string>;
  readonly requires: Requires;
  /** Throw unless a value matches the Actor's Schema for it. */
  readonly check: {
    readonly input: Check;
    readonly props: Check;
    readonly model: Check;
    readonly state: Check;
    readonly message: Check;
    readonly emits: Check;
  };
  /** The Schemas it was defined with, as written; one it was not given is absent. */
  readonly schemas: {
    readonly input?: Schema.Top;
    readonly props?: Schema.Top;
    readonly model?: Schema.Top;
    readonly state?: Schema.Top;
    readonly message?: Schema.Top;
    readonly emits?: Schema.Top;
    /** Each Operation's, by name. */
    readonly operations?: Readonly<Record<string, OperationSchemas>>;
    /** Each data entry's, by name. */
    readonly data?: Readonly<Record<string, DataSchemas>>;
  };
  /** The Schemas a saved Snapshot or a log is written and read with: what it holds of an Instance, and its Messages. */
  readonly encoding: {
    readonly props: Encoding;
    readonly model: Encoding;
    readonly state: Encoding;
    readonly message: Encoding;
  };
  readonly init: (input: unknown) => {
    readonly model?: unknown;
    readonly state?: Tagged;
  };
  /** The Updates by State tag, and the top-level ones under `'*'`. */
  readonly update: Readonly<
    Record<string, Readonly<Record<string, Function | undefined>> | undefined>
  >;
  readonly workers: Readonly<Record<string, WorkerDefinition>>;
  /** Its data entries, by name: each read for as long as the Instance lives. */
  readonly data: Readonly<Record<string, DataDefinition>>;
  readonly operations: Readonly<Record<string, OperationDefinition>>;
  /** The top-level Provides, built once when the Instance starts. */
  readonly provides: ProvideDefinition | undefined;
  /** Each State's Provides, built each time it is entered. */
  readonly stateProvides: Readonly<
    Record<string, ProvideDefinition | undefined>
  >;
  readonly hasWork: boolean;
  /** The Children of each State: the top-level ones, then the State's own. */
  readonly children: Readonly<
    Record<string, Readonly<Record<string, SlotDefinition>> | undefined>
  >;
  /** The slots written at the top: they last as long as the Instance. */
  readonly lasting: ReadonlyArray<string>;
}
