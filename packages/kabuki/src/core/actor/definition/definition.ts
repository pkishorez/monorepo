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

export const RUN: unique symbol = Symbol.for('@kestack/kabuki/Command/run');

export type Check = (value: unknown, what: string) => void;

export interface Encoding {
  readonly encode: (value: unknown) => unknown;
  readonly decode: (value: unknown) => unknown;
}

export interface SlotDefinition {
  readonly definition: ActorDefinition;
  readonly kind: 'always' | 'while' | 'each';
  readonly keyed: boolean;
  readonly keys: (held: AnyHeld) => ReadonlyArray<string>;
  readonly input: (held: AnyHeld, key: string) => unknown;
  readonly props: (held: AnyHeld, key: string) => unknown;
  readonly emits: Readonly<
    Record<string, ((event: Tagged, key: string) => Tagged) | undefined>
  >;
}

export interface WorkerDefinition {
  readonly kind: 'instance' | 'state' | 'while' | 'each';
  readonly state?: string;
  readonly keys: (held: AnyHeld) => ReadonlyArray<string>;
  readonly run: Function;
}

export interface DataSchemas {
  readonly schema: Schema.Top;
  readonly initial?: unknown;
}

export interface DataDefinition {
  readonly schema: Schema.Top;
  readonly initial: unknown;
  readonly args?: (own: Own) => unknown;
  readonly read: Function;
  readonly check: Check;
  readonly encoding: Encoding;
}

export interface OperationDefinition {
  readonly run: Function;
  readonly stream: boolean;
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
  readonly description?: string;
  readonly states: ReadonlyArray<string>;
  readonly requires: Requires;
  readonly check: {
    readonly input: Check;
    readonly props: Check;
    readonly model: Check;
    readonly state: Check;
    readonly message: Check;
    readonly emits: Check;
  };
  readonly schemas: {
    readonly input?: Schema.Top;
    readonly props?: Schema.Top;
    readonly model?: Schema.Top;
    readonly state?: Schema.Top;
    readonly message?: Schema.Top;
    readonly emits?: Schema.Top;
    readonly operations?: Readonly<Record<string, OperationSchemas>>;
    readonly data?: Readonly<Record<string, DataSchemas>>;
  };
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
  readonly update: Readonly<
    Record<string, Readonly<Record<string, Function | undefined>> | undefined>
  >;
  readonly workers: Readonly<Record<string, WorkerDefinition>>;
  readonly data: Readonly<Record<string, DataDefinition>>;
  readonly operations: Readonly<Record<string, OperationDefinition>>;
  readonly provides: ProvideDefinition | undefined;
  readonly stateProvides: Readonly<
    Record<string, ProvideDefinition | undefined>
  >;
  readonly children: Readonly<
    Record<string, Readonly<Record<string, SlotDefinition>> | undefined>
  >;
  readonly lasting: ReadonlyArray<string>;
}
