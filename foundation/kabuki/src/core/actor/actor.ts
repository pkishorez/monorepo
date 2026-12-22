import type {
  AnyChild,
  Behavior,
  DeclaredOperations,
  Doubled,
  MakeChild,
  OpenOfBehavior,
  ProvidedOf,
  Undeclared,
  Unprovided,
  KidsByState,
  OperationsAsked,
  Unread,
} from './build.ts';
import type {
  ActorDefinition,
  AnyHeld,
  Listed,
  DataDefinition,
  DataEntry,
  DataSchemas,
  Encoding,
  ProvideDefinition,
  OperationDefinition,
  OperationSchemas,
  Requires,
  Single,
  SlotDefinition,
  Tagged,
  WorkerDefinition,
} from './definition/index.ts';
import { blueprintOf } from './blueprint.ts';
import type { Blueprint } from './blueprint.ts';
import { checkerOf } from './check.ts';
import { Effect, Schema, SchemaAST } from 'effect';
import { structOf, taggedOf } from './schemas.ts';
import type {
  Codec,
  StructOf,
  StructWritten,
  TaggedOf,
  TaggedWritten,
} from './schemas.ts';

declare const types: unique symbol;

/** The Actor interface, by a name that does not clash with the `Actor` value. */
export interface ActorType<
  out Name extends string,
  out Input,
  out Props,
  out Model,
  out State extends Tagged,
  out Msg extends Tagged,
  out Kids,
  out Needs,
  out Qs = {},
  out Emits = never,
  out D = {},
> {
  readonly name: Name;
  /** What it is and does, as plain data: made the first time it is read. */
  readonly blueprint: Blueprint;
  /** How the engine holds it. */
  // @internal
  readonly definition: ActorDefinition;
  readonly [types]?: {
    readonly input: Input;
    readonly props: Props;
    readonly model: Model;
    readonly state: State;
    readonly message: Msg;
    readonly children: Kids;
    readonly open: Needs;
    readonly operations: Qs;
    readonly emits: Emits;
    readonly data: D;
  };
}

export type AnyActor = ActorType<
  string,
  any,
  any,
  any,
  any,
  any,
  any,
  any,
  any,
  any,
  any
>;

export type Types<A> =
  A extends ActorType<
    any,
    infer Input,
    infer Props,
    infer Model,
    infer State,
    infer Msg,
    infer Kids,
    infer Needs,
    infer Qs,
    infer Emits,
    infer D
  >
    ? {
        input: Input;
        props: Props;
        model: Model;
        state: State;
        message: Msg;
        /** Slots per State tag. */
        children: Kids;
        open: Needs;
        /** Its Operations, by name. */
        operations: Qs;
        /** What it Emits to its parent. */
        emits: Emits;
        /** Its data entries, by name, each as a `DataEntry`. */
        data: D;
      }
    : never;

export interface Defined<
  Name extends string,
  Input,
  Props,
  Model,
  State extends Tagged,
  Msg extends Tagged,
  R extends Requires,
  Emits extends Tagged = never,
  Qs extends DeclaredOperations = {},
  D = {},
> {
  readonly name: Name;
  readonly shape: Shape<Input, Props, Model, State, Msg, R, Emits>;
  /** Its Operations' types, as declared: read by the types alone, never there. */
  readonly '~operations'?: Qs;
  /** Its data entries' types, each as a `DataEntry`: read by the types alone, never there. */
  readonly '~data'?: D;
}

export interface Buildable<
  Name extends string,
  Input,
  Props,
  Model,
  State extends Tagged,
  Msg extends Tagged,
  R extends Requires,
  Emits extends Tagged,
  Qs extends DeclaredOperations,
  D = {},
> {
  /**
   * How it behaves, at the top for as long as the Instance lives and under
   * `states` in one block per State for as long as that State lasts: its
   * Provides, the Capabilities it names and the Layer that builds them, its
   * Children, each made with `Actor.child` and each slot name used once,
   * its Updates under `on`, its Workers, and its answers to its Operations;
   * and at the top, under `data`, how it reads each data entry.
   */
  build<
    const B extends Behavior<Input, Props, Model, State, Msg, R, Emits, Qs, D>,
  >(
    behavior: B & Undeclared<B, Qs> & Unprovided<B> & Doubled<B> & Unread<B, D>,
  ): BuiltOf<
    Defined<Name, Input, Props, Model, State, Msg, R, Emits, Qs, D>,
    B
  >;
}

export type AnyDefined = Defined<
  string,
  any,
  any,
  any,
  any,
  any,
  any,
  any,
  any,
  any
>;

export interface Shape<
  Input,
  Props,
  Model,
  State,
  Msg,
  R extends Requires,
  Emits = never,
> {
  /** What the Actor is about, in a sentence, for whoever reads its Blueprint. */
  readonly description?: string;
  /** The Capabilities its own Workers, Commands and Provides use. */
  readonly requires?: R;
  /** What a parent hands this Actor when it Invokes it, which init starts from. */
  readonly input?: Codec<Input>;
  /** What a parent hands this Actor for as long as it lives, worked out again after each of the parent's Updates. */
  readonly props?: Codec<Props>;
  readonly model?: Codec<Model>;
  readonly message?: Codec<Msg>;
  readonly state?: Codec<State>;
  /** What it tells its parent, which the parent's slot for it turns into the parent's own Messages. */
  readonly emits?: Codec<Emits>;
  /** The questions code outside the tree may ask it, by name: what each is asked with, and what it answers. */
  readonly operations?: Readonly<Record<string, OperationSchemas>>;
  /** What it reads from outside, by name: each entry's Schema, and what it holds before a value is set. */
  readonly data?: Readonly<Record<string, DataSchemas>>;
}

export interface Written {
  readonly description?: string;
  readonly requires?: Requires;
  readonly input?: StructWritten;
  readonly props?: StructWritten;
  readonly model?: StructWritten;
  readonly state?: TaggedWritten;
  readonly message?: TaggedWritten;
  readonly emits?: TaggedWritten;
  readonly operations?: { readonly [name: string]: OperationWritten };
  readonly data?: { readonly [name: string]: DataWritten };
}

export interface DataWritten {
  readonly schema: Codec<any>;
  readonly initial?: unknown;
}

export type OperationWritten = {
  readonly args?: StructWritten;
  readonly error?: Schema.Top;
} & (
  | { readonly result: Schema.Top; readonly stream?: never }
  | { readonly stream: Schema.Top; readonly result?: never }
);

type Field<W, K extends string> = W extends { readonly [P in K]: infer X }
  ? X
  : undefined;

type InputOf<W> = [Field<W, 'input'>] extends [undefined]
  ? void
  : StructOf<Field<W, 'input'>>;
type PropsOf<W> = [Field<W, 'props'>] extends [undefined]
  ? void
  : StructOf<Field<W, 'props'>>;
type ModelOf<W> = [Field<W, 'model'>] extends [undefined]
  ? {}
  : StructOf<Field<W, 'model'>>;
type StateOf<W> = [Field<W, 'state'>] extends [undefined]
  ? Single
  : TaggedOf<Field<W, 'state'>>;
type TagsOf<W, K extends string> = [Field<W, K>] extends [undefined]
  ? never
  : TaggedOf<Field<W, K>>;
export type DeclaredOf<W> = W extends { readonly operations: infer Q }
  ? {
      readonly [K in keyof Q]: {
        readonly args: Q[K] extends { readonly args: infer X }
          ? StructOf<X>
          : void;
        readonly result: Q[K] extends {
          readonly stream: infer Y extends Schema.Top;
        }
          ? Y['Type']
          : Q[K] extends { readonly result: infer Y extends Schema.Top }
            ? Y['Type']
            : never;
        readonly stream: Q[K] extends { readonly stream: Schema.Top }
          ? true
          : false;
      } & (Q[K] extends { readonly error: infer E extends Schema.Top }
        ? { readonly error: E['Type'] }
        : {});
    }
  : {};
type RequiresOf<W> = W extends { readonly requires: infer R extends Requires }
  ? R
  : readonly [];

type EntryOf<E> = E extends { readonly schema: infer S extends Schema.Top }
  ? DataEntry<
      S['Type'],
      E extends { readonly initial: infer I }
        ? [I] extends [S['Type']]
          ? S['Type']
          : I
        : null
    >
  : never;

export type DataOfWritten<W> = W extends { readonly data: infer DW }
  ? { readonly [K in keyof DW]: EntryOf<DW[K]> }
  : {};

/** The Actor `define` gives for what it was written with, with its own `build`. */
export type DefinedOf<Name extends string, W> = Defined<
  Name,
  InputOf<W>,
  PropsOf<W>,
  ModelOf<W>,
  StateOf<W>,
  TagsOf<W, 'message'>,
  RequiresOf<W>,
  TagsOf<W, 'emits'>,
  DeclaredOf<W>,
  DataOfWritten<W>
> &
  Buildable<
    Name,
    InputOf<W>,
    PropsOf<W>,
    ModelOf<W>,
    StateOf<W>,
    TagsOf<W, 'message'>,
    RequiresOf<W>,
    TagsOf<W, 'emits'>,
    DeclaredOf<W>,
    DataOfWritten<W>
  >;

export type Refused<W> = (ModelOf<W> extends ReadonlyArray<unknown>
  ? { readonly model: 'the Model must be a struct' }
  : ModelOf<W> extends object
    ? unknown
    : { readonly model: 'the Model must be a struct' }) &
  ([Field<W, 'state'>] extends [undefined]
    ? unknown
    : [StateOf<W>] extends [never]
      ? { readonly state: 'every State must be tagged' }
      : unknown);

export const shapeOf = (
  written: Written,
): Shape<unknown, unknown, unknown, Tagged, Tagged, Requires, Tagged> => {
  const shape = {
    description: written.description,
    requires: written.requires,
    input: structOf(written.input),
    props: structOf(written.props),
    model: structOf(written.model),
    state: taggedOf(written.state),
    message: taggedOf(written.message),
    emits: taggedOf(written.emits),
    operations:
      written.operations &&
      Object.fromEntries(
        Object.entries(written.operations).map(([name, written]) => [
          name,
          operationOf(name, written),
        ]),
      ),
    data: written.data && dataOf(written.data),
  };
  return Object.fromEntries(
    Object.entries(shape).filter(([, value]) => value !== undefined),
  );
};

const dataOf = (
  written: NonNullable<Written['data']>,
): Readonly<Record<string, DataSchemas>> =>
  Object.fromEntries(
    Object.entries(written).map(([name, entry]) => {
      if (!entry || !Schema.isSchema(entry.schema))
        throw new Error(
          `[@kestack/kabuki] data "${name}" is declared with its Schema: \`{ schema, initial? }\``,
        );
      return [
        name,
        'initial' in entry
          ? { schema: entry.schema, initial: entry.initial }
          : { schema: entry.schema },
      ];
    }),
  );

const operationOf = (
  name: string,
  written: OperationWritten,
): OperationSchemas => {
  const { args, result, stream, error } = written as {
    readonly args?: StructWritten;
    readonly result?: Schema.Top;
    readonly stream?: Schema.Top;
    readonly error?: Schema.Top;
  };
  if ((result === undefined) === (stream === undefined))
    throw new Error(
      `[@kestack/kabuki] Operation "${name}" answers with one \`result\` or a \`stream\`: declare exactly one`,
    );
  return {
    ...(args === undefined ? {} : { args: structOf(args)! }),
    ...(result === undefined ? {} : { result }),
    ...(stream === undefined ? {} : { stream }),
    ...(error === undefined ? {} : { error }),
  };
};

function define<const Name extends string, const W extends Written = {}>(
  name: Name,
  written: W & Refused<W>,
): DefinedOf<Name, W> {
  const definition = {
    name,
    shape: shapeOf(written),
    build: (behavior: unknown) => build(definition, behavior),
  };
  return definition as unknown as DefinedOf<Name, W>;
}

export type BehaviorOf<D> =
  D extends Defined<
    any,
    infer Input,
    infer Props,
    infer Model,
    infer State,
    infer Msg,
    infer R,
    infer Emits,
    infer Qs,
    infer D
  >
    ? Behavior<Input, Props, Model, State, Msg, R, Emits, Qs, D>
    : never;

export type BuiltOf<D, B> =
  D extends Defined<
    infer Name,
    infer Input,
    infer Props,
    infer Model,
    infer State,
    infer Msg,
    infer R,
    infer Emits,
    infer Qs,
    infer D
  >
    ? ActorType<
        Name,
        Input,
        Props,
        Model,
        State,
        Msg,
        { readonly [T in State['_tag']]: KidsByState<State, B>[T] },
        OpenOfBehavior<R, B>,
        OperationsAsked<B, Qs>,
        Emits,
        D
      > &
        ProvidesFor<ProvidedOf<B>>
    : never;

type ProvidesFor<P> = [P] extends [never]
  ? unknown
  : { readonly '~provides'?: P };

/** The Capabilities an Actor Provides to everything below it in every State: read by the types alone. */
export type ProvidesOf<A> = A extends { readonly '~provides'?: infer P }
  ? unknown extends P
    ? never
    : NonNullable<P>
  : never;

function build(
  definition: Pick<AnyDefined, 'name' | 'shape'>,
  behavior: any,
): AnyActor {
  return {
    name: definition.name,
    definition: definitionOf(definition.name, definition.shape, behavior),
    get blueprint() {
      return blueprintOf(this.definition);
    },
  };
}

type Block = {
  readonly data?: unknown;
  readonly provides?: ProvideDefinition;
  readonly children?: Readonly<Record<string, AnyChild>>;
  readonly on?: Record<string, Function>;
  readonly workers?: Record<string, any>;
  readonly operations?: Record<string, Function>;
};

const definitionOf = (
  name: string,
  shape: Shape<any, any, any, any, any, any, any>,
  behavior: Block & {
    readonly init?: ActorDefinition['init'];
    readonly states?: Record<string, Block | undefined>;
  },
): ActorDefinition => {
  if ('state' in behavior)
    throw new Error(
      `[@kestack/kabuki] ${name}: the blocks of its States are written under \`states\`, not \`state\``,
    );
  for (const [tag, block] of Object.entries(behavior.states ?? {})) {
    if (block && 'data' in block)
      throw new Error(
        `[@kestack/kabuki] ${name}: data is read at the top of \`build\`, not in ${tag}`,
      );
    if (block && 'operations' in block)
      throw new Error(
        `[@kestack/kabuki] ${name}: Operations are answered at the top of \`build\`, not in ${tag}`,
      );
  }
  const data = readsOf(name, shape.data ?? {}, behavior.data);
  const blocks = behavior.states ?? {};
  const states = statesOf(shape.state, blocks);
  const top = slots(name, behavior.children);
  const provides = providesOf(name, behavior.provides, 'at the top');
  const lasting = Object.keys(top);

  const children: Record<string, Record<string, SlotDefinition>> = {};
  const update: Record<string, Record<string, Function>> = {};
  const stateProvides: Record<string, ProvideDefinition | undefined> = {};
  const workers: Record<string, WorkerDefinition> = {};
  const addWorkers = (from: Block, state: string | undefined) => {
    for (const [worker, written] of Object.entries(from.workers ?? {})) {
      if (workers[worker])
        throw new Error(
          `[@kestack/kabuki] ${name}: Worker "${worker}" is written twice`,
        );
      workers[worker] = workerOf(written, state);
    }
  };

  const declared = shape.operations ?? {};
  const operations: Record<string, OperationDefinition> = {};
  for (const [operation, run] of Object.entries(behavior.operations ?? {})) {
    const schemas = declared[operation];
    if (!schemas)
      throw new Error(
        `[@kestack/kabuki] ${name}: Operation "${operation}" is answered but not declared in \`define\``,
      );
    if (typeof run !== 'function')
      throw new Error(
        `[@kestack/kabuki] ${name}: Operation "${operation}" is answered by a function \`(self, args) => Effect\``,
      );
    operations[operation] = {
      run,
      stream: schemas.stream !== undefined,
      objectArgs:
        schemas.args !== undefined && SchemaAST.isObjects(schemas.args.ast),
      check: {
        args: checkerOf(name)(schemas.args),
        result: checkerOf(name)(schemas.stream ?? schemas.result),
        error: checkerOf(name)(schemas.error),
      },
    };
  }

  if (behavior.on) update['*'] = behavior.on as Record<string, Function>;
  addWorkers(behavior, undefined);
  for (const tag of states) {
    const block = blocks[tag] ?? {};
    const own = slots(name, block.children);
    for (const slot of Object.keys(own))
      if (slot in top)
        throw new Error(
          `[@kestack/kabuki] ${name}: Child "${slot}" is written at the top and in ${tag}; a slot name is used once per Actor`,
        );
    children[tag] = { ...top, ...own };
    if (block.on) update[tag] = block.on as Record<string, Function>;
    stateProvides[tag] = providesOf(name, block.provides, `in ${tag}`);
    addWorkers(block, tag);
  }
  for (const tag of tagsOf(shape.message))
    if (!Object.values(update).some((rules) => tag in rules))
      Effect.runSync(
        Effect.logWarning(
          `[@kestack/kabuki] ${name}: Message "${tag}" has no rule at the top or in any State, so it is always ignored`,
        ),
      );
  for (const operation of Object.keys(declared))
    if (!operations[operation])
      Effect.runSync(
        Effect.logWarning(
          `[@kestack/kabuki] ${name}: Operation "${operation}" is declared but answered nowhere, so asking it always fails`,
        ),
      );

  return {
    name,
    ...(shape.description === undefined
      ? {}
      : { description: shape.description }),
    states,
    requires: shape.requires ?? [],
    check: {
      input: checkerOf(name)(shape.input),
      props: checkerOf(name)(shape.props),
      model: checkerOf(name)(shape.model),
      state: checkerOf(name)(shape.state),
      message: checkerOf(name)(shape.message),
      emits: checkerOf(name)(shape.emits),
    },
    schemas: Object.fromEntries(
      (
        [
          'input',
          'props',
          'model',
          'state',
          'message',
          'emits',
          'operations',
          'data',
        ] as const
      ).flatMap((what) => (shape[what] ? [[what, shape[what]]] : [])),
    ),
    encoding: {
      props: encodingOf(shape.props),
      model: encodingOf(shape.model),
      state: encodingOf(shape.state),
      message: encodingOf(shape.message),
    },
    init: behavior.init ?? (() => ({})),
    update,
    workers,
    data,
    operations,
    provides,
    stateProvides,
    hasWork:
      provides !== undefined ||
      Object.values(stateProvides).some((each) => each !== undefined) ||
      Object.keys(data).length > 0 ||
      Object.keys(workers).length > 0,
    children,
    lasting,
  };
};

const readsOf = (
  name: string,
  declared: Readonly<Record<string, DataSchemas>>,
  written: unknown,
): Readonly<Record<string, DataDefinition>> => {
  if (written !== undefined && (typeof written !== 'object' || !written))
    throw new Error(
      `[@kestack/kabuki] ${name}: \`data\` is an object of reads, by the name each entry is declared by`,
    );
  const reads = (written ?? {}) as Readonly<Record<string, unknown>>;
  for (const entry of Object.keys(reads))
    if (!Object.hasOwn(declared, entry))
      throw new Error(
        `[@kestack/kabuki] ${name}: data "${entry}" is read but not declared in \`define\``,
      );
  return Object.fromEntries(
    Object.entries(declared).map(([entry, { schema, initial }]) => {
      const read = (Object.hasOwn(reads, entry) ? reads[entry] : undefined) as
        | { readonly args?: unknown; readonly read?: unknown }
        | undefined;
      if (!read)
        throw new Error(
          `[@kestack/kabuki] ${name}: data "${entry}" is declared but not read: its Build says how, under \`data\``,
        );
      if (
        typeof read.read !== 'function' ||
        (read.args !== undefined && typeof read.args !== 'function')
      )
        throw new Error(
          `[@kestack/kabuki] ${name}: data "${entry}" is read as \`{ args?: (held) => args, read: ({ args, set }) => Effect }\``,
        );
      const definition: DataDefinition = {
        schema,
        initial: initial === undefined ? null : initial,
        read: read.read as Function,
        check: checkerOf(name)(schema),
        encoding: encodingOf(schema as Codec<unknown>),
      };
      return [
        entry,
        read.args === undefined
          ? definition
          : {
              ...definition,
              args: read.args as NonNullable<DataDefinition['args']>,
            },
      ];
    }),
  );
};

const providesOf = (
  name: string,
  provides: unknown,
  where: string,
): ProvideDefinition | undefined => {
  if (provides === undefined) return undefined;
  const { capabilities, layer } = (provides ??
    {}) as Partial<ProvideDefinition>;
  if (!Array.isArray(capabilities) || typeof layer !== 'function')
    throw new Error(
      `[@kestack/kabuki] ${name}: \`provides\` ${where} names the Capabilities it gives beside the Layer that builds them: \`{ capabilities: [Key], layer: (self) => Layer }\``,
    );
  return { capabilities, layer };
};

/** One Child, as `Actor.child` makes it: its Actor and its options, as written. */
const child = ((actor: AnyActor, options: object = {}): AnyChild => {
  if (!actor || typeof actor !== 'object' || !('definition' in actor))
    throw new Error(
      '[@kestack/kabuki] `Actor.child` takes a built Actor first, then its options',
    );
  return { ...options, actor };
}) as MakeChild;

const slots = (
  name: string,
  children: Block['children'],
): Record<string, SlotDefinition> => {
  if (typeof children === 'function')
    throw new Error(
      `[@kestack/kabuki] ${name}: \`children\` is an object of Children, each made with \`Actor.child\`, not a function`,
    );
  return Object.fromEntries(
    Object.entries(children ?? {}).map(([slot, made]) => [slot, slotOf(made)]),
  );
};

const ONE: ReadonlyArray<string> = [''];
const NONE: ReadonlyArray<string> = [];
const LISTS_ONE: Listed = { keys: ONE };
const LISTS_NONE: Listed = { keys: NONE };
const NOTHING = () => undefined;

const listsOf = ({
  each,
  while: exists,
  key,
}: AnyChild): SlotDefinition['lists'] => {
  if (each && key)
    return (held, before) => {
      const rows: ReadonlyArray<unknown> = each(held);
      if (before?.rows === rows) return before;
      return { rows, keys: rows.map((row): string => key(row)) };
    };
  if (each) return (held) => ({ keys: each(held) });
  const one = (held: AnyHeld): Listed =>
    key ? { keys: [key(held)] } : LISTS_ONE;
  return exists ? (held) => (exists(held) ? one(held) : LISTS_NONE) : one;
};

const slotOf = (child: AnyChild): SlotDefinition => {
  const { each, while: exists } = child;
  return {
    definition: child.actor.definition,
    kind: each ? 'each' : exists ? 'while' : 'always',
    keyed: !each && child.key !== undefined,
    lists: listsOf(child),
    input: (child.input ?? NOTHING) as SlotDefinition['input'],
    props: (child.props ?? NOTHING) as SlotDefinition['props'],
    handsProps: child.props !== undefined,
    emits: (child.emits ?? {}) as SlotDefinition['emits'],
  };
};

const statesOf = (
  schema: unknown,
  blocks: Record<string, unknown>,
): ReadonlyArray<string> => {
  if (!schema) return ['Single'];
  const cases = (schema as { readonly cases?: Record<string, unknown> }).cases;
  return Object.keys(cases ?? blocks);
};

const AS_IS: Encoding = { encode: (value) => value, decode: (value) => value };

const encodingOf = (schema: Codec<unknown> | undefined): Encoding =>
  schema
    ? {
        encode: Schema.encodeUnknownSync(schema),
        decode: Schema.decodeUnknownSync(schema),
      }
    : AS_IS;

const tagsOf = (schema: Schema.Top | undefined): ReadonlyArray<string> => {
  if (!schema) return [];
  const { ast } = schema;
  return (SchemaAST.isUnion(ast) ? ast.types : [ast]).flatMap((member) =>
    SchemaAST.isObjects(member)
      ? member.propertySignatures.flatMap(({ name, type }) =>
          name === '_tag' && SchemaAST.isLiteral(type)
            ? [String(type.literal)]
            : [],
        )
      : [],
  );
};

const workerOf = (worker: any, state: string | undefined): WorkerDefinition => {
  const { run } = worker;
  const own: (held: AnyHeld) => ReadonlyArray<string> =
    'each' in worker
      ? worker.each
      : 'while' in worker
        ? (held) => (worker.while(held) ? ONE : NONE)
        : () => ONE;
  const kind =
    'each' in worker
      ? 'each'
      : 'while' in worker
        ? 'while'
        : state === undefined
          ? 'instance'
          : 'state';
  if (state === undefined) return { kind, keys: own, run };
  return {
    kind,
    state,
    keys: (held) => (held.state._tag === state ? own(held) : NONE),
    run,
  };
};

/**
 * An Actor, in two steps, which together are its Definition.
 *
 * `define` takes its Shape: its Schemas and Requires, which fix every type,
 * what it Emits to its parent, and the Operations code outside the tree may ask
 * it, each with what it is asked with and what it answers. The Shape's own
 * `build` takes how it behaves. `child` makes each Child a level names, typed
 * by the level it is in.
 */
export const Actor = { define, child };
