import { Schema } from 'effect';
import type { Risk } from '@kestack/connect-protocol/agent';

export type ActionFor = 'rpc' | 'mcp' | 'both';

export type ActionKind = 'query' | 'mutation';

export type Fields = Schema.Struct.Fields;

export type Input = Fields | Schema.Struct<Fields>;

export type FieldsOf<I> =
  I extends Schema.Struct<infer F> ? F : I extends Fields ? I : undefined;

export interface Action<
  Name extends string = string,
  I extends Fields | undefined = Fields | undefined,
  O extends Schema.Top = Schema.Top,
  E extends Schema.Top = Schema.Top,
  F extends ActionFor = ActionFor,
> {
  readonly _tag: 'Action';
  readonly name: Name;
  readonly about: string | undefined;
  readonly input: I;
  readonly output: O;
  readonly error: E;
  readonly for: F;
  readonly kind: ActionKind;
  readonly risk: Risk;
  readonly changes: boolean;
  readonly confirm: boolean;
  readonly example: ExampleOf<I> | undefined;
}

export type ExampleOf<I> = [I] extends [Fields]
  ? Schema.Struct<I>['Type']
  : undefined;

export interface StreamAction<
  Name extends string = string,
  I extends Fields | undefined = Fields | undefined,
  O extends Schema.Top = Schema.Top,
  E extends Schema.Top = Schema.Top,
> {
  readonly _tag: 'Stream';
  readonly name: Name;
  readonly about: string | undefined;
  readonly input: I;
  readonly output: O;
  readonly error: E;
  readonly for: 'rpc';
}

export type AnyAction =
  | Action<string, any, any, any, any>
  | StreamAction<string, any, any, any>;

export type MutationAction = Action<string, any, any, any, any> & {
  readonly kind: 'mutation';
};

interface Common<I extends Input | undefined, O, E> {
  readonly input?: I;
  readonly output: O;
  readonly error?: E;
}

interface RpcOnly {
  readonly about?: string;
  readonly for: 'rpc';
}

interface ToAgents<F> {
  readonly about: string;
  readonly for?: F;
}

interface Risky<I> {
  readonly risk: Risk;
  readonly example?: ExampleOf<FieldsOf<I>>;
}

const fieldsOf = (input: Input | undefined): Fields | undefined =>
  input === undefined
    ? undefined
    : Schema.isSchema(input)
      ? (input as Schema.Struct<Fields>).fields
      : input;

const made = (
  name: string,
  kind: ActionKind,
  risk: Risk,
  options: Common<Input | undefined, Schema.Top, Schema.Top> & {
    readonly about?: string;
    readonly for?: ActionFor;
    readonly example?: unknown;
  },
): Action => ({
  _tag: 'Action',
  name,
  about: options.about,
  input: fieldsOf(options.input),
  output: options.output,
  error: options.error ?? Schema.Never,
  for: options.for ?? 'both',
  kind,
  risk,
  changes: kind === 'mutation',
  confirm: risk === 'danger',
  example: options.example as never,
});

function query<
  const Name extends string,
  O extends Schema.Top,
  I extends Input | undefined = undefined,
  E extends Schema.Top = typeof Schema.Never,
>(
  name: Name,
  options: Common<I, O, E> & RpcOnly,
): Action<Name, FieldsOf<NoInfer<I>>, NoInfer<O>, NoInfer<E>, 'rpc'>;
function query<
  const Name extends string,
  O extends Schema.Top,
  I extends Input | undefined = undefined,
  E extends Schema.Top = typeof Schema.Never,
  const F extends 'mcp' | 'both' = 'both',
>(
  name: Name,
  options: Common<I, O, E> & ToAgents<F>,
): Action<Name, FieldsOf<NoInfer<I>>, NoInfer<O>, NoInfer<E>, NoInfer<F>>;
function query(
  name: string,
  options: Common<Input | undefined, Schema.Top, Schema.Top> & {
    readonly about?: string;
    readonly for?: ActionFor;
  },
): Action {
  return made(name, 'query', 'safe', options);
}

function mutation<
  const Name extends string,
  O extends Schema.Top,
  I extends Input | undefined = undefined,
  E extends Schema.Top = typeof Schema.Never,
>(
  name: Name,
  options: Common<I, O, E> & RpcOnly & Risky<NoInfer<I>>,
): Action<Name, FieldsOf<NoInfer<I>>, NoInfer<O>, NoInfer<E>, 'rpc'>;
function mutation<
  const Name extends string,
  O extends Schema.Top,
  I extends Input | undefined = undefined,
  E extends Schema.Top = typeof Schema.Never,
  const F extends 'mcp' | 'both' = 'both',
>(
  name: Name,
  options: Common<I, O, E> & ToAgents<F> & Risky<NoInfer<I>>,
): Action<Name, FieldsOf<NoInfer<I>>, NoInfer<O>, NoInfer<E>, NoInfer<F>>;
function mutation(
  name: string,
  options: Common<Input | undefined, Schema.Top, Schema.Top> & {
    readonly about?: string;
    readonly for?: ActionFor;
    readonly risk: Risk;
    readonly example?: unknown;
  },
): Action {
  return made(name, 'mutation', options.risk, options);
}

const stream = <
  const Name extends string,
  O extends Schema.Top,
  I extends Input | undefined = undefined,
  E extends Schema.Top = typeof Schema.Never,
>(
  name: Name,
  options: {
    readonly about?: string;
    readonly input?: I;
    readonly output: O;
    readonly error?: E;
  },
): StreamAction<Name, FieldsOf<NoInfer<I>>, NoInfer<O>, NoInfer<E>> => ({
  _tag: 'Stream',
  name,
  about: options.about,
  input: fieldsOf(options.input) as FieldsOf<I>,
  output: options.output,
  error: (options.error ?? Schema.Never) as E,
  for: 'rpc',
});

export const Action = { query, mutation, stream } as const;
