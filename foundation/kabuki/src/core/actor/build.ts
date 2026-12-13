import type { Effect, Layer, Scope, Stream } from 'effect';
import type { Command } from './command.ts';
import type { ActorType as Actor, AnyActor, Types } from './actor.ts';
import type {
  Held,
  IdsOf,
  Only,
  Requires,
  Single,
  Tagged,
} from './definition/index.ts';
import type { Self } from './self.ts';

export type Rules<
  Model,
  State,
  Props,
  Msg extends Tagged,
  R extends Requires,
  Next,
  Emits extends Tagged = never,
  D = {},
> = {
  readonly [K in Msg['_tag']]?: (
    message: Only<Msg, K>,
    scope: Held<Model, State, Props, D> & {
      /** The Message's Time, in milliseconds since the Runtime started. */
      readonly at: number;
    },
  ) => {
    /** The fields of the Model that change; the rest stay as they are. */
    readonly model?: Partial<Model>;
    readonly state?: Next;
    /** What to tell the parent, each turned into one of its Messages by the Child's slot. */
    readonly emit?: Emits | ReadonlyArray<Emits>;
    /** The Commands to run, concurrently. */
    readonly command?:
      | Command<Msg | void, IdsOf<R>>
      | ReadonlyArray<Command<Msg | void, IdsOf<R>>>;
  };
};

export type Run<Model, State, Props, Msg, R extends Requires, D = {}> = (
  self: Self<Model, State, Msg, Props, D>,
  key: string,
) => Effect.Effect<unknown, never, IdsOf<R> | Scope.Scope>;

/**
 * Work that runs for exactly as long as its Condition holds, read from the
 * Instance's own data, Props included, whenever it changes.
 *
 * Where it is written is part of the Condition: at the top it is owned by the
 * Instance, in a State's block by that State. Inside that, it runs always,
 * `while` a test is true, or once per key `each` names. When the Condition
 * stops holding, its Scope closes.
 */
export type Worker<
  Model,
  State,
  Msg,
  R extends Requires,
  Props = void,
  D = {},
> =
  | {
      readonly while?: never;
      readonly each?: never;
      readonly run: Run<Model, State, Props, Msg, R, D>;
    }
  | {
      readonly while: (held: Held<Model, State, Props, D>) => boolean;
      readonly each?: never;
      readonly run: Run<Model, State, Props, Msg, R, D>;
    }
  | {
      readonly while?: never;
      readonly each: (
        held: Held<Model, State, Props, D>,
      ) => ReadonlyArray<string>;
      readonly run: Run<Model, State, Props, Msg, R, D>;
    };

export type Workers<
  Model,
  State,
  Msg,
  R extends Requires,
  Props = void,
  D = {},
> = Readonly<Record<string, Worker<Model, State, Msg, R, Props, D>>>;

export type ValueOf<E> =
  Extract<E, { readonly status: 'changing' | 'ready' }> extends {
    readonly value: infer A;
  }
    ? A
    : never;

export interface Read<Model, State, Props, A, R extends Requires> {
  readonly args?: (held: {
    readonly model: Model;
    readonly state: State;
    readonly props: Props;
  }) => unknown;
  readonly read: (given: {
    /** What `args` gave, for the key this read runs for. */
    readonly args: any;
    /** Keep a value for this key, checked against the entry's Schema. */
    readonly set: (value: A) => Effect.Effect<void>;
  }) => Effect.Effect<unknown, never, IdsOf<R> | Scope.Scope>;
}

export type Reads<Model, State, Props, R extends Requires, D> = [
  keyof D,
] extends [never]
  ? { readonly data?: never }
  : {
      readonly data: {
        readonly [K in keyof D]: Read<Model, State, Props, ValueOf<D[K]>, R>;
      };
    };

/**
 * What became of a Message an Operation, or code outside the tree, Sent:
 * `handled` by a rule, `ignored` with none for it in its State, `queued`
 * behind one being played, or `refused`, with the Runtime stopped, its
 * Instance gone, or the Message not matching its Schema.
 */
export type Sent = 'handled' | 'ignored' | 'queued' | 'refused';

export type OperationSelf<Model, State, Msg, Props = void, D = {}> = Omit<
  Self<Model, State, Msg, Props, D>,
  'send'
> & {
  /** Send the Instance a Message, from this Operation, and say what became of it. */
  readonly send: (message: Msg) => Effect.Effect<Sent>;
  /** Wait until what it holds passes `test`, read now and after every change: what it holds then, narrowed as the test narrows it. */
  readonly until: {
    <N extends Held<Model, State, Props, D>>(
      test: (held: Held<Model, State, Props, D>) => held is N,
    ): Effect.Effect<N>;
    (
      test: (held: Held<Model, State, Props, D>) => boolean,
    ): Effect.Effect<Held<Model, State, Props, D>>;
  };
};

export type Declared = {
  readonly args: unknown;
  readonly result: unknown;
  readonly stream: boolean;
  readonly error?: unknown;
};

export type DeclaredOperations = { readonly [name: string]: Declared };

type FailureOf<Q> = Q extends { readonly error: infer E } ? E : any;

export type Answer<
  Model,
  State,
  Msg,
  R extends Requires,
  Props,
  Q extends Declared,
  D = {},
> = (
  self: OperationSelf<Model, State, Msg, Props, D>,
  args: Q['args'],
) => Q['stream'] extends true
  ? Stream.Stream<Q['result'], FailureOf<Q>, IdsOf<R>>
  : Effect.Effect<Q['result'], FailureOf<Q>, IdsOf<R>>;

export type Operations<
  Model,
  State,
  Msg,
  R extends Requires,
  Props,
  Qs extends DeclaredOperations,
  D = {},
> = {
  readonly [K in keyof Qs]?: Answer<Model, State, Msg, R, Props, Qs[K], D>;
};

export type Given<A, D> = ([Types<A>['input']] extends [void]
  ? { readonly input?: (data: D, key: string) => Types<A>['input'] }
  : { readonly input: (data: D, key: string) => Types<A>['input'] }) &
  ([Types<A>['props']] extends [void]
    ? { readonly props?: (data: D, key: string) => Types<A>['props'] }
    : { readonly props: (data: D, key: string) => Types<A>['props'] });

export type Hears<A, Msg> = [Types<A>['emits']] extends [never]
  ? { readonly emits?: never }
  : {
      readonly emits?: {
        readonly [K in Extract<Types<A>['emits'], Tagged>['_tag']]?: (
          event: Only<Types<A>['emits'], K>,
          key: string,
        ) => Msg;
      };
    };

export type ChildOptions<A, D, Msg> = Given<A, D> & Hears<A, Msg>;

declare const made: unique symbol;

export interface Made<D = any, Msg = any> {
  readonly actor: AnyActor;
  /**
   * Required, and only `Actor.child` makes it, so a Child written by hand does
   * not compile.
   */
  readonly [made]: (data: D) => Msg;
}

type Heard<A, Msg> = [Types<A>['emits']] extends [never] ? never : Msg;

/** A Child as `Actor.child` makes it, as its parent's type keeps it: its Actor, and whether it is one of `each` or there `while` a test holds. */
export type Slot<
  A,
  Kind extends 'always' | 'while' | 'each' = 'always',
  D = any,
  Msg = any,
> = {
  readonly actor: A;
  readonly [made]: (data: D) => Heard<A, Msg>;
} & (Kind extends 'each'
  ? { readonly each: Function }
  : Kind extends 'while'
    ? { readonly while: Function }
    : { readonly while?: never });

type Bare<A> = [Types<A>['input'], Types<A>['props']] extends [void, void]
  ? true
  : false;

export interface MakeChild {
  <A extends AnyActor, D, Msg>(
    actor: A,
    options: ChildOptions<A, NoInfer<D>, NoInfer<Msg>> & {
      readonly each: (data: NoInfer<D>) => ReadonlyArray<string>;
      readonly while?: never;
      readonly key?: never;
    },
  ): Slot<A, 'each', D, Msg>;
  <A extends AnyActor, D, Msg>(
    actor: A,
    options: ChildOptions<A, NoInfer<D>, NoInfer<Msg>> & {
      readonly while: (data: NoInfer<D>) => boolean;
      readonly each?: never;
      readonly key?: (data: NoInfer<D>) => string;
    },
  ): Slot<A, 'while', D, Msg>;
  <A extends AnyActor, D, Msg>(
    actor: A,
    ...options: Bare<A> extends true
      ? [options?: Always<A, NoInfer<D>, NoInfer<Msg>>]
      : [options: Always<A, NoInfer<D>, NoInfer<Msg>>]
  ): Slot<A, 'always', D, Msg>;
}

type Always<A, D, Msg> = ChildOptions<A, D, Msg> & {
  readonly while?: never;
  readonly each?: never;
  readonly key?: (data: D) => string;
};

export interface AnyChild {
  readonly actor: AnyActor;
  readonly while?: Function;
  readonly each?: Function;
  readonly key?: Function;
  readonly input?: Function;
  readonly props?: Function;
  readonly emits?: Readonly<Record<string, Function | undefined>>;
}

export type ActorOf<C> = C extends { readonly actor: infer A } ? A : never;

export type KidsOf<L> = L extends { readonly children: infer C } ? C : {};

/**
 * One level of an Actor's behavior: the top, for as long as the Instance
 * lives, or one State's block, for as long as that State lasts.
 */
export type Level<
  Model,
  State,
  Props,
  Msg extends Tagged,
  R extends Requires,
  Next,
  Emits extends Tagged = never,
  D = {},
> = {
  /**
   * The Capabilities this level gives everything below it: their keys, and the
   * one Layer that builds exactly those, from what the Actor Requires.
   *
   * Only the ones named reach below.
   */
  readonly provides?: {
    readonly capabilities: Requires;
    readonly layer: (
      self: Self<Model, State, Msg, Props, D>,
    ) => Layer.Layer<any, never, IdsOf<R>>;
  };
  /** The Children of this level, each made with `Actor.child`, by name. */
  readonly children?: Readonly<
    Record<string, Made<Held<Model, State, Props, D>, Msg>>
  >;
  /** The Updates: per Message, the Model's changes, the next State, the Commands and what to Emit. */
  readonly on?: Rules<Model, State, Props, Msg, R, Next, Emits, D>;
  readonly workers?: Workers<Model, State, Msg, R, Props, D>;
};

/** How the top answers the Operations `define` declares, by name: only the top answers any. */
export type Answers<
  Model,
  State,
  Msg,
  R extends Requires,
  Props,
  Qs extends DeclaredOperations,
  D,
> = { readonly operations?: Operations<Model, State, Msg, R, Props, Qs, D> };

export type ModelInit<Model> = {} extends Model
  ? { readonly model?: Model }
  : { readonly model: Model };

export type BlockOf<B, T extends PropertyKey> = B extends {
  readonly states: { readonly [K in T]: infer L };
}
  ? L
  : {};

export type IsSingle<State> = [State] extends [Single] ? true : false;

export type Behavior<
  Input,
  Props,
  Model,
  State extends Tagged,
  Msg extends Tagged,
  R extends Requires,
  Emits extends Tagged = never,
  Qs extends DeclaredOperations = {},
  D = {},
> =
  IsSingle<State> extends true
    ? Level<Model, Single, Props, Msg, R, never, Emits, D> &
        Reads<Model, Single, Props, R, D> &
        Answers<Model, Single, Msg, R, Props, Qs, D> & {
          readonly states?: never;
        } & ([Input] extends [void]
          ? {} extends Model
            ? { readonly init?: (input: Input) => ModelInit<Model> }
            : { readonly init: (input: Input) => ModelInit<Model> }
          : { readonly init: (input: Input) => ModelInit<Model> })
    : Level<Model, State, Props, Msg, R, State, Emits, D> &
        Reads<Model, State, Props, R, D> &
        Answers<Model, State, Msg, R, Props, Qs, D> & {
          /** The first Model and State, from the Input. */
          readonly init: (
            input: Input,
          ) => { readonly state: State } & ModelInit<Model>;
          /** One block per State, holding only while it lasts. */
          readonly states?: {
            readonly [T in State['_tag']]?: Level<
              Model,
              Only<State, T>,
              Props,
              Msg,
              R,
              State,
              Emits,
              D
            >;
          };
        };

export type Unread<B, D> = B extends { readonly data: infer DB }
  ? [Exclude<keyof DB, keyof D>] extends [never]
    ? unknown
    : {
        readonly data: {
          readonly [
            K in Exclude<keyof DB, keyof D>
          ]: 'is read but not declared in `define`';
        };
      }
  : unknown;

type AnsweredInStates<B> = B extends { readonly states: infer S }
  ? {
      [T in keyof S]-?: NonNullable<S[T]> extends { readonly operations: any }
        ? T
        : never;
    }[keyof S]
  : never;

export type Undeclared<B, Qs> = ([AnsweredInStates<B>] extends [never]
  ? unknown
  : {
      readonly 'answers Operations in a State, not at the top': AnsweredInStates<B>;
    }) &
  UndeclaredNames<B, Qs>;

type UndeclaredNames<B, Qs> = [
  B extends { readonly operations: infer Q }
    ? Exclude<keyof Q, keyof Qs>
    : never,
] extends [infer Extra]
  ? [Extra] extends [never]
    ? unknown
    : { readonly 'answers an Operation `define` does not declare': Extra }
  : never;

type Misprovided<L> = L extends {
  readonly provides: {
    readonly capabilities: infer C extends Requires;
    readonly layer: (...args: any) => Layer.Layer<infer P, any, any>;
  };
}
  ? 0 extends 1 & P
    ? never
    : [Exclude<IdsOf<C>, P>] extends [never]
      ? [Exclude<P, IdsOf<C>>] extends [never]
        ? never
        : {
            readonly 'its Layer builds a Capability `capabilities` does not name': Exclude<
              P,
              IdsOf<C>
            >;
          }
      : {
          readonly 'names a Capability its Layer does not build': Exclude<
            IdsOf<C>,
            P
          >;
        }
  : never;

export type Unprovided<B> = ([Misprovided<B>] extends [never]
  ? unknown
  : { readonly provides: Misprovided<B> }) &
  (B extends { readonly states: infer S }
    ? [{ [T in keyof S]-?: Misprovided<NonNullable<S[T]>> }[keyof S]] extends [
        never,
      ]
      ? unknown
      : {
          readonly states: {
            readonly [
              T in keyof S as [Misprovided<NonNullable<S[T]>>] extends [never]
                ? never
                : T
            ]: { readonly provides: Misprovided<NonNullable<S[T]>> };
          };
        }
    : unknown);

type Again<B, L> = Extract<keyof KidsOf<L>, keyof KidsOf<B>>;

export type Doubled<B> = B extends { readonly states: infer S }
  ? [{ [T in keyof S]-?: Again<B, NonNullable<S[T]>> }[keyof S]] extends [never]
    ? unknown
    : {
        readonly states: {
          readonly [
            T in keyof S as [Again<B, NonNullable<S[T]>>] extends [never]
              ? never
              : T
          ]: {
            readonly children: {
              readonly [K in Again<B, NonNullable<S[T]>>]: {
                readonly 'is a slot name the top already has: each is used once per Actor': K;
              };
            };
          };
        };
      }
  : unknown;

export type ProvidedOf<L> = L extends {
  readonly provides: { readonly capabilities: infer C extends Requires };
}
  ? IdsOf<C>
  : never;

export type OpenOf<A> =
  A extends Actor<any, any, any, any, any, any, any, infer O, any, any>
    ? O
    : never;

export type KidsOpen<C> = { [K in keyof C]: OpenOf<ActorOf<C[K]>> }[keyof C];

export type OpenOfBehavior<R extends Requires, B> =
  | IdsOf<R>
  | Exclude<KidsOpen<KidsOf<B>>, ProvidedOf<B>>
  | (B extends { readonly states: infer S }
      ? {
          [T in keyof S]: Exclude<
            KidsOpen<KidsOf<S[T]>>,
            ProvidedOf<B> | ProvidedOf<S[T]>
          >;
        }[keyof S]
      : never) extends infer O
  ? O
  : never;

export type SlotOf<C> = C extends {
  readonly actor: infer A;
  readonly each: Function;
}
  ? { readonly actor: A; readonly each: Function }
  : C extends { readonly actor: infer A; readonly while: Function }
    ? { readonly actor: A; readonly while: Function }
    : C extends { readonly actor: infer A }
      ? { readonly actor: A }
      : never;

export type KidsByState<State extends Tagged, B> = {
  readonly [T in State['_tag']]: {
    readonly [K in keyof (KidsOf<B> & KidsOf<BlockOf<B, T>>)]: SlotOf<
      (KidsOf<B> & KidsOf<BlockOf<B, T>>)[K]
    >;
  };
};

export type KidsIn<A, T> = T extends keyof Types<A>['children']
  ? Types<A>['children'][T]
  : {};

export type ChildAs<C, N> = C extends { readonly each: Function }
  ? ReadonlyArray<N & { readonly key: string }>
  : C extends { readonly while: Function }
    ? N | undefined
    : N;

export type OperationsOf<L> = L extends { readonly operations: infer Q }
  ? Q
  : {};

type FailsWith<F> = F extends (...params: any) => infer O
  ? O extends Effect.Effect<any, infer E, any>
    ? E
    : O extends Stream.Stream<any, infer E, any>
      ? E
      : never
  : never;

export type AskOf<F, Q> = Q extends Declared
  ? {
      readonly args: Q['args'];
      readonly result: Q['result'];
      readonly stream: Q['stream'];
      readonly error: Q extends { readonly error: infer E } ? E : FailsWith<F>;
    }
  : never;

/** The Operations a behavior answers, for code outside the tree: by name. */
export type OperationsAsked<B, Qs> = {
  readonly [K in keyof OperationsOf<B>]: AskOf<
    OperationsOf<B>[K],
    K extends keyof Qs ? Qs[K] : never
  >;
};

export type OperationsIn<A> = Types<A>['operations'];

export type OperationAs<Q, S> = Q extends {
  readonly args: infer X;
  readonly result: infer Y;
  readonly stream: infer T;
  readonly error: infer E;
}
  ? [X] extends [void]
    ? () => AnswerAs<T, Y, E | S>
    : (args: X) => AnswerAs<T, Y, E | S>
  : never;

type AnswerAs<T, Y, E> = T extends true
  ? Stream.Stream<Y, E>
  : Effect.Effect<Y, E>;
