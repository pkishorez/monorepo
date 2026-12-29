import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import type { RpcSchema } from 'effect/rpc';
import type { AnyEntityESchema } from '@kestack/std-toolkit/eschema';

export type Entity = AnyEntityESchema;

export type Input = Schema.Struct.Fields;

export type Output = Schema.Codec<object, unknown, never, never>;

/** Why an App's server refused, in words for a person and for an AI. */
export class Refused extends Schema.TaggedError<Refused>()('Refused', {
  why: Schema.String,
}) {
  override get message(): string {
    return this.why;
  }
}

/** How one row looks as a card in a chat with the Assistant. */
export interface AppCard {
  readonly title: string;
  /** One short line under the title. */
  readonly line?: string | null;
  /** The path of a picture, one of the files the App's server lets its UI read. */
  readonly picture?: string | null;
}

/** Rows an App's server keeps, which its UI follows as they change. */
export interface Collection<E extends Entity = Entity> {
  readonly kind: 'collection';
  readonly entity: E;
  readonly mcp: string | null;
  readonly card: ((row: never) => AppCard) | null;
}

/** One value an App's server gives: asked for, or followed as it changes when `live`. */
export interface Single<
  I extends Input = Input,
  O extends Output = Output,
  Live extends boolean = boolean,
> {
  readonly kind: 'single';
  readonly input: I;
  readonly output: O;
  readonly live: Live;
  readonly mcp: string | null;
}

/** Something an App's server does, and the entity it answers with once changed. */
export interface Mutation<
  I extends Input = Input,
  E extends Entity | null = Entity | null,
> {
  readonly kind: 'mutation';
  readonly input: I;
  readonly changes: E;
  readonly mcp: MutationMcp | null;
}

interface MutationMcp {
  readonly does: 'change' | 'delete';
  readonly description: string;
}

/**
 * Rows of `entity`, kept on the device and followed by the UI.
 *
 * `mcp` describes them to an AI, which may then list them; without it only the
 * UI reads them. `card` says how one looks in a chat, where the Assistant may
 * then show it and a press opens it in the App.
 */
export const collection = <E extends Entity>({
  entity,
  mcp,
  card,
}: {
  readonly entity: E;
  readonly mcp?: string;
  readonly card?: (row: E['Type']) => AppCard;
}): Collection<E> => ({
  kind: 'collection',
  entity,
  mcp: mcp ?? null,
  card: card ?? null,
});

type InputIn<Options> = Options extends {
  readonly input: infer I extends Input;
}
  ? I
  : {};

interface SingleOptions {
  readonly input?: Input;
  readonly output: Output;
  readonly live?: boolean;
  readonly mcp?: string;
}

/**
 * One value for each `input`.
 *
 * With `live` the UI follows it as it changes, else it asks once. `mcp`
 * describes it to an AI, which may then read it; without it only the UI does.
 */
export const single = <const Options extends SingleOptions>(
  options: Options,
): Single<
  InputIn<Options>,
  Options['output'],
  Options extends { readonly live: true } ? true : false
> => ({
  kind: 'single',
  input: (options.input ?? {}) as never,
  output: options.output,
  live: (options.live ?? false) as never,
  mcp: options.mcp ?? null,
});

interface MutationOptions {
  readonly input?: Input;
  readonly changes?: Entity;
  readonly mcp?: MutationMcp;
}

/**
 * A change, named by a verb and a noun.
 *
 * `changes` is the entity it answers with. `mcp` says whether it changes or
 * deletes and describes it to an AI, which may then do it; without it only the
 * UI can.
 */
export const mutation = <const Options extends MutationOptions>(
  options: Options,
): Mutation<
  InputIn<Options>,
  Options extends { readonly changes: infer E extends Entity } ? E : null
> => ({
  kind: 'mutation',
  input: (options.input ?? {}) as never,
  changes: (options.changes ?? null) as never,
  mcp: options.mcp ?? null,
});

/** The parts of an App's contract, each by its name. */
export type AppParts = Readonly<
  Record<string, Collection | Single | Mutation<Input, any>>
>;

const After = { after: Schema.NullOr(Schema.String) };

type Rows<E extends Entity> = Schema.$Array<E['entity']>;

type CallOf<Name extends string, Part> =
  Part extends Collection<infer E>
    ? Rpc.Rpc<
        Name,
        Schema.Struct<typeof After>,
        RpcSchema.Stream<Rows<E>, typeof Refused>
      >
    : Part extends Single<infer I, infer O, infer Live>
      ? Live extends true
        ? Rpc.Rpc<Name, Schema.Struct<I>, RpcSchema.Stream<O, typeof Refused>>
        : Rpc.Rpc<Name, Schema.Struct<I>, O, typeof Refused>
      : Part extends Mutation<infer I, infer E>
        ? Rpc.Rpc<
            Name,
            Schema.Struct<I>,
            E extends Entity ? E['entity'] : Schema.Void,
            typeof Refused
          >
        : never;

type CallsOf<Parts extends AppParts> = {
  [Name in keyof Parts & string]: CallOf<Name, Parts[Name]>;
}[keyof Parts & string];

/** What an App's server and its UI agree on, as `defineAppContract` makes it. */
export interface AppContract<Parts extends AppParts = AppParts> {
  readonly parts: Parts;
  /** The calls its UI makes, as an RPC group. */
  readonly calls: RpcGroup.RpcGroup<CallsOf<Parts>>;
}

/** Any App's contract. */
export interface AnyAppContract {
  readonly parts: AppParts;
  readonly calls: RpcGroup.Any;
}

const callOf = (name: string, part: AppParts[string]): Rpc.Any => {
  switch (part.kind) {
    case 'collection':
      return Rpc.make(name, {
        payload: After,
        success: Schema.Array(part.entity.entity),
        error: Refused,
        stream: true,
      });
    case 'single':
      return Rpc.make(name, {
        payload: part.input,
        success: part.output,
        error: Refused,
        stream: part.live,
      });
    case 'mutation':
      return Rpc.make(name, {
        payload: part.input,
        success:
          part.changes === null ? Schema.Void : (part.changes as Entity).entity,
        error: Refused,
      });
  }
};

/** An App's contract, from the collections, singles and mutations it has by name. */
export const defineAppContract = <const Parts extends AppParts>(
  parts: Parts,
): AppContract<Parts> => ({
  parts,
  calls: RpcGroup.make(
    ...Object.entries(parts).map(([name, part]) => callOf(name, part)),
  ) as never,
});
