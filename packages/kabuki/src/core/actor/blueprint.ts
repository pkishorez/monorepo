import { Schema, SchemaAST } from 'effect';
import type {
  ActorDefinition,
  DataSchemas,
  OperationSchemas,
} from './definition/index.ts';

/** What an Actor is and does: its name, what it is about, its Schemas, its Requires, and its levels, the top and each State. */
export interface Blueprint {
  readonly name: string;
  /** What it is about, as `define` was given it. */
  readonly description?: string;
  readonly schemas: BlueprintSchemas;
  /** The keys of the Capabilities its own code may use. */
  readonly requires: ReadonlyArray<string>;
  /** What holds in every State, for as long as the Instance lives. */
  readonly top: BlueprintLevel;
  /** What holds in each State, for as long as it lasts, by tag: every State it can be in. */
  readonly state: Readonly<Record<string, BlueprintState>>;
}

export interface BlueprintSchemas {
  readonly input?: Schema.Top;
  readonly model: Schema.Top;
  readonly props?: Schema.Top;
  readonly emits?: Schema.Top;
  /** Each Operation's, by name. */
  readonly operations?: Readonly<Record<string, OperationSchemas>>;
  /** Each data entry's, and what it holds before a value is set, by name. */
  readonly data?: Readonly<Record<string, DataSchemas>>;
}

/** One level of an Actor: its top, or one State's block. */
export interface BlueprintLevel {
  /** The Messages it has an Update for, each with its Schema, by tag. */
  readonly on: Readonly<Record<string, Schema.Top>>;
  readonly workers: ReadonlyArray<BlueprintWorker>;
  /** The data entries it reads, each with its Schema: only the top reads any. */
  readonly reads: ReadonlyArray<BlueprintRead>;
  /** Its Children, by slot. */
  readonly children: Readonly<Record<string, BlueprintChild>>;
  /** The Operations it answers, by name: only the top answers any. */
  readonly operations: ReadonlyArray<string>;
  /** The keys of the Capabilities it Provides to everything below it. */
  readonly provides: ReadonlyArray<string>;
}

export interface BlueprintState extends BlueprintLevel {
  readonly data: Schema.Top;
}

export interface BlueprintWorker {
  readonly name: string;
  readonly kind: 'instance' | 'state' | 'while' | 'each';
}

/** One data entry: its name, its Schema, and whether its read is keyed by args. */
export interface BlueprintRead {
  readonly name: string;
  readonly schema: Schema.Top;
  /** Whether its Build gives `args`: without, it is read once, keyed `''`. */
  readonly keyed: boolean;
}

export interface BlueprintChild {
  readonly blueprint: Blueprint;
  readonly kind: 'always' | 'while' | 'each';
  readonly keyed: boolean;
}

const EMPTY = Schema.Struct({});
const SINGLE = Schema.TaggedStruct('Single', {});

const NOTHING: BlueprintLevel = {
  on: {},
  workers: [],
  reads: [],
  children: {},
  operations: [],
  provides: [],
};

const made = new WeakMap<ActorDefinition, Blueprint>();

export const blueprintOf = (definition: ActorDefinition): Blueprint => {
  const kept = made.get(definition);
  if (kept) return kept;
  const { schemas } = definition;
  const blueprint: { -readonly [K in keyof Blueprint]: Blueprint[K] } = {
    name: definition.name,
    ...(definition.description === undefined
      ? {}
      : { description: definition.description }),
    schemas: {
      ...(schemas.input ? { input: schemas.input } : {}),
      model: schemas.model ?? EMPTY,
      ...(schemas.props ? { props: schemas.props } : {}),
      ...(schemas.emits ? { emits: schemas.emits } : {}),
      ...(schemas.operations ? { operations: schemas.operations } : {}),
      ...(schemas.data ? { data: schemas.data } : {}),
    },
    requires: definition.requires.map(({ key }) => key),
    top: NOTHING,
    state: {},
  };
  made.set(definition, blueprint);

  const lasting = new Set(definition.lasting);
  const level = (state: string | undefined): BlueprintLevel => {
    const provides =
      state === undefined
        ? definition.provides
        : definition.stateProvides[state];
    const slots = definition.children[state ?? definition.states[0]!] ?? {};
    return {
      on: Object.fromEntries(
        Object.keys(definition.update[state ?? '*'] ?? {}).map((tag) => [
          tag,
          caseOf(schemas.message, tag) ?? Schema.Unknown,
        ]),
      ),
      workers: Object.entries(definition.workers)
        .filter(([, worker]) => worker.state === state)
        .map(([name, { kind }]) => ({ name, kind })),
      reads:
        state === undefined
          ? Object.entries(definition.data).map(([name, { schema, args }]) => ({
              name,
              schema,
              keyed: args !== undefined,
            }))
          : [],
      children: Object.fromEntries(
        Object.entries(slots)
          .filter(([slot]) => lasting.has(slot) === (state === undefined))
          .map(([slot, { definition, kind, keyed }]) => [
            slot,
            { blueprint: blueprintOf(definition), kind, keyed },
          ]),
      ),
      operations: state === undefined ? Object.keys(definition.operations) : [],
      provides: (provides?.capabilities ?? []).map(({ key }) => key),
    };
  };
  blueprint.top = level(undefined);
  blueprint.state = Object.fromEntries(
    definition.states.map((tag) => [
      tag,
      {
        ...level(tag),
        data: schemas.state
          ? (caseOf(schemas.state, tag) ?? schemas.state)
          : SINGLE,
      },
    ]),
  );
  return blueprint;
};

/**
 * The Blueprint at a place in the tree an Actor can grow: the root's name, then
 * one segment per Child, its slot, after its parent's State and a `:` when it
 * is written in a State, `App/Inside:downloads/files`.
 *
 * Undefined where no Child is written.
 */
const at = (root: Blueprint, place: string): Blueprint | undefined => {
  const [name, ...path] = place.split('/');
  if (name !== root.name) return undefined;
  let here: Blueprint | undefined = root;
  for (const segment of path) {
    if (!here) return undefined;
    const colon = segment.indexOf(':');
    const level: BlueprintLevel | undefined =
      colon === -1 ? here.top : own(here.state, segment.slice(0, colon));
    here = level && own(level.children, segment.slice(colon + 1))?.blueprint;
  }
  return here;
};

const own = <T>(record: Readonly<Record<string, T>>, key: string) =>
  Object.hasOwn(record, key) ? record[key] : undefined;

const caseOf = (
  schema: Schema.Top | undefined,
  tag: string,
): Schema.Top | undefined => {
  if (!schema) return undefined;
  const { cases, members } = schema as {
    readonly cases?: Readonly<Record<string, Schema.Top>>;
    readonly members?: ReadonlyArray<Schema.Top>;
  };
  if (cases) return own(cases, tag);
  if (members)
    return members.find((member) => tagOf(member.ast) === tag) ?? undefined;
  return tagOf(schema.ast) === tag ? schema : undefined;
};

const tagOf = (ast: SchemaAST.AST): string | undefined => {
  if (!SchemaAST.isObjects(ast)) return undefined;
  const found = ast.propertySignatures.find(({ name }) => name === '_tag');
  return found && SchemaAST.isLiteral(found.type)
    ? String(found.type.literal)
    : undefined;
};

/**
 * The Messages an Actor has an Update for in a State, by tag: the top's, then
 * the State's own.
 *
 * Any other is ignored there. An unknown State has only the top's.
 */
const handles = (
  blueprint: Blueprint,
  state: string,
): ReadonlyArray<string> => [
  ...new Set([
    ...Object.keys(blueprint.top.on),
    ...Object.keys(own(blueprint.state, state)?.on ?? {}),
  ]),
];

/** Reading an Actor's Blueprint: the one at a place in its tree, and the Messages it handles in a State. */
export const Blueprint = { at, handles };
