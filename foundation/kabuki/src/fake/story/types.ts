import type { Arbitrary, Schema } from 'effect';
import type {
  ActorOf,
  Instance,
  KidsIn,
  Snapshot,
  Types,
} from '../../core/index.ts';

type Tags<A> = Types<A>['state']['_tag'];

type SlotsOf<A> = { [T in Tags<A>]: keyof KidsIn<A, T> & string }[Tags<A>];

type ChildAt<A, S> = {
  [T in Tags<A>]: S extends keyof KidsIn<A, T> ? KidsIn<A, T>[S] : never;
}[Tags<A>];

/** The Actor of the Child at slot `S` of `A`, in whichever State it is written. */
export type ChildOf<A, S> = ActorOf<ChildAt<A, S>>;

/** The slots of `A` that hold a list, one Child per key. */
export type EachSlots<A> = {
  [S in SlotsOf<A>]: ChildAt<A, S> extends { readonly each: Function }
    ? S
    : never;
}[SlotsOf<A>];

/** The slots of `A` that hold one Child, or none. */
export type OneSlots<A> = Exclude<SlotsOf<A>, EachSlots<A>>;

/** A Message of `A`. */
export type MessageOf<A> = Types<A>['message'];

/** What `A` Emits. */
export type EmitOf<A> = Types<A>['emits'];

type Owed<T> = 0 extends 1 & T
  ? false
  : [T] extends [void]
    ? false
    : undefined extends T
      ? false
      : true;

/** What a Story mounts its Actor with, as a parent would: its Input, and its Props. */
export type Mounted<A> = {
  readonly input?: Types<A>['input'];
  readonly props?: Types<A>['props'];
} & (Owed<Types<A>['input']> extends true
  ? { readonly input: Types<A>['input'] }
  : {}) &
  (Owed<Types<A>['props']> extends true
    ? { readonly props: Types<A>['props'] }
    : {});

/** `mounted`, left out when the Actor needs neither Input nor Props. */
export type MountedArgs<A> = true extends
  | Owed<Types<A>['input']>
  | Owed<Types<A>['props']>
  ? [mounted: Mounted<A>]
  : [mounted?: Mounted<A>];

/** A Child as its parent places it now: the key it is held under, and the Input and Props its slot gives it. */
export interface Placed<C> {
  readonly key?: string;
  readonly input: Types<C>['input'];
  readonly props: Types<C>['props'];
}

/** The Children placed now, by slot: one, a list for an `each`, or none. */
export type Children<A> = {
  readonly [S in SlotsOf<A>]?: ChildAt<A, S> extends {
    readonly each: Function;
  }
    ? ReadonlyArray<Placed<ChildOf<A, S>> & { readonly key: string }>
    : Placed<ChildOf<A, S>>;
};

/** A Worker the data asks for now, or a Command an Update asked for that is not resolved yet. */
export type Running =
  | {
      readonly kind: 'worker';
      readonly name: string;
      /** The key a Worker of `each` runs for. */
      readonly key?: string;
    }
  | { readonly kind: 'command'; readonly name: string; readonly args: unknown };

/** The Actor between two steps, as a Story sees it. */
export interface StoryRecord<A> {
  readonly state: Types<A>['state'];
  readonly model: Types<A>['model'];
  /** What the parent hands it now. */
  readonly props: Types<A>['props'];
  readonly children: Children<A>;
  /** The Workers wanted, then the Commands asked for and not resolved, oldest first. */
  readonly running: ReadonlyArray<Running>;
  /** The whole tree: the Actor's Instance at the root, its Children's below it. */
  readonly snapshot: Snapshot<A>;
}

/** `childEmit`: as if the Child at a slot, and key for an `each`, Emitted it. */
export interface ChildEmit<A, Self> {
  <S extends OneSlots<A>>(slot: S, emit: EmitOf<ChildOf<A, S>>): Self;
  <S extends EachSlots<A>>(
    slot: S,
    key: string,
    emit: EmitOf<ChildOf<A, S>>,
  ): Self;
}

/**
 * A cursor over one Story: each step runs at once and returns the cursor,
 * so steps chain, and the test reads the Actor from it between them.
 *
 * A step throws, on the line that called it, on a Message its Schema
 * refuses, on an Update that throws, and while an Emit is not acknowledged
 * with `emitted`. A Message with no rule in the State now is ignored.
 */
export interface Steps<A> extends Omit<StoryRecord<A>, 'props'> {
  /** The Actor now, Props included. */
  readonly current: StoryRecord<A>;
  /** Send a Message, as anyone outside the Actor would. */
  send(message: MessageOf<A>): this;
  /**
   * Send what a running Worker or Command reports.
   *
   * A Command, the oldest of that name, is resolved, with no Message when
   * it reports none; a Worker runs on while its data asks for it. A Worker
   * of `each` is named by its key too, as in `resolve('upload', '3', …)`;
   * without one, the first key's reports. Throws when nothing of that name,
   * and key, is running.
   */
  resolve(name: string, message?: MessageOf<A>): this;
  resolve(name: string, key: string, message: MessageOf<A>): this;
  /** Hand new Props, as the parent does after its Update. */
  props(next: Types<A>['props']): this;
  /**
   * As if a Child Emitted it: the slot's own `emits` turns it into the
   * Actor's Message, which is then Sent.
   *
   * Throws when no Child is there, or the slot does not hear it.
   */
  readonly childEmit: ChildEmit<A, this>;
  /**
   * Check that a Worker, by name and key, or a Command, by name, is running.
   *
   * A Command, the oldest of that name not acknowledged yet, is then
   * acknowledged: the end check leaves it be.
   */
  expectRunning(name: string, key?: string): this;
  /** Acknowledge the oldest Emit no step acknowledged yet, after checking it is `emit`. */
  emitted(emit: EmitOf<A>): this;
}

/** One Update a step ran: the Instance before, the Message, and the Instance after. */
export interface Transition<A> {
  readonly before: Instance<A>;
  readonly message: MessageOf<A>;
  readonly after: Instance<A>;
}

/** What a running Worker, given its key, or Command, given its args, may report, by name. */
export type Reports<Args, Msg> = Readonly<
  Record<string, ReadonlyArray<Msg> | ((args: Args) => ReadonlyArray<Msg>)>
>;

/** The moves `check` and `explore` make beside Messages, and the rules they check after each. */
export interface Rules<A> {
  /** Props the parent may hand at any step. */
  readonly props?: ReadonlyArray<Types<A>['props']> | undefined;
  /** What each Worker may report while the data asks for it. */
  readonly workers?: Reports<string | undefined, MessageOf<A>> | undefined;
  /** What each Command may report while it is running; it is then resolved. */
  readonly commands?: Reports<unknown, MessageOf<A>> | undefined;
  /** Checked after the mount and every step: fails by returning `false` or throwing. */
  readonly invariant?: ((record: StoryRecord<A>) => boolean | void) | undefined;
  /** Checked on each Update a step runs: fails by returning `false` or throwing. */
  readonly transition?:
    | ((transition: Transition<A>) => boolean | void)
    | undefined;
}

/** Where `check` takes its values from: a Schema, an Arbitrary, or a function of the Model giving one. */
export type Generated<In, Out> =
  | Schema.Schema<Out>
  | Arbitrary.Arbitrary<Out>
  | ((input: In) => Arbitrary.Arbitrary<Out>);

/** The options of `check`: its moves and rules, and Effect's own check options, such as `runs` and `seed`. */
export interface CheckOptions<A> extends Rules<A>, Arbitrary.CheckOptions {
  /** The Messages to send: by default, any the Actor's Message Schema allows. */
  readonly messages?: Generated<Types<A>['model'], MessageOf<A>> | undefined;
}

/** The options of `explore`: its moves and rules, and its bounds. */
export interface ExploreOptions<A> extends Rules<A> {
  /**
   * The Messages to send at each step.
   *
   * By default every Message in the Shape, each field taking every value
   * of its Literals or boolean, else its Schema's `examples`.
   */
  readonly messages?:
    | ReadonlyArray<MessageOf<A>>
    | ((model: Types<A>['model']) => ReadonlyArray<MessageOf<A>>)
    | undefined;
  /** The most steps in one Story. */
  readonly depth: number;
  /** The most distinct records before it throws: 10,000 by default. */
  readonly states?: number | undefined;
}

/** What a passing `explore` searched. */
export interface Explored {
  /** The distinct records it reached. */
  readonly states: number;
  /** No move from a record reached leads to a new one, so no Story of any length fails. */
  readonly closed: boolean;
}
