import { Schema } from 'effect';

export type ActionFor = 'rpc' | 'mcp' | 'both';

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
  readonly changes: boolean;
  readonly confirm: boolean;
}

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

interface Common<I extends Input | undefined, O, E> {
  readonly input?: I;
  readonly output: O;
  readonly error?: E;
  readonly changes?: boolean;
  readonly confirm?: boolean;
}

const fieldsOf = (input: Input | undefined): Fields | undefined =>
  input === undefined
    ? undefined
    : Schema.isSchema(input)
      ? (input as Schema.Struct<Fields>).fields
      : input;

function make<
  const Name extends string,
  O extends Schema.Top,
  I extends Input | undefined = undefined,
  E extends Schema.Top = typeof Schema.Never,
>(
  name: Name,
  options: Common<I, O, E> & { readonly about?: string; readonly for: 'rpc' },
): Action<Name, FieldsOf<NoInfer<I>>, NoInfer<O>, NoInfer<E>, 'rpc'>;
function make<
  const Name extends string,
  O extends Schema.Top,
  I extends Input | undefined = undefined,
  E extends Schema.Top = typeof Schema.Never,
  const F extends 'mcp' | 'both' = 'both',
>(
  name: Name,
  options: Common<I, O, E> & { readonly about: string; readonly for?: F },
): Action<Name, FieldsOf<NoInfer<I>>, NoInfer<O>, NoInfer<E>, NoInfer<F>>;
function make(
  name: string,
  options: Common<Input | undefined, Schema.Top, Schema.Top> & {
    readonly about?: string;
    readonly for?: ActionFor;
  },
): Action {
  return {
    _tag: 'Action',
    name,
    about: options.about,
    input: fieldsOf(options.input),
    output: options.output,
    error: options.error ?? Schema.Never,
    for: options.for ?? 'both',
    changes: (options.changes ?? false) || (options.confirm ?? false),
    confirm: options.confirm ?? false,
  };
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

export const Action = { make, stream } as const;
