import { Exit, Schema } from 'effect';
import type { Codec, Outcome, PlaceSchema } from '../../../routing/index.ts';

export const PATH = '/_kabuki/load';

export interface RoutesOnWire {
  readonly every: ReadonlyArray<PlaceSchema>;
  readonly route: Codec<unknown>;
}

export interface Line {
  readonly name: string;
  readonly outcome: Outcome;
}

export const NDJSON = 'application/x-ndjson';

export interface Wanted {
  readonly name: string;
  readonly params: Readonly<Record<string, unknown>>;
}

const Ask = Schema.Struct({
  places: Schema.Array(
    Schema.Struct({ name: Schema.String, params: Schema.Unknown }),
  ),
});

export const loadable = (routes: RoutesOnWire) =>
  new Map(
    routes.every.flatMap((place) =>
      place.input ? [[place.name, place] as const] : [],
    ),
  );

type Places = ReturnType<typeof loadable>;

const placeOf = (places: Places, name: string) => {
  const place = places.get(name);
  if (!place)
    throw new Error(`[@kestack/kabuki/start] ${name} is not a place with data`);
  return place;
};

const sync = <A>(exit: Exit.Exit<A, unknown>, what: string): A => {
  if (Exit.isSuccess(exit)) return exit.value;
  throw new Error(`[@kestack/kabuki/start] ${what}`, { cause: exit.cause });
};

export const writeAsk = (places: Places, wanted: ReadonlyArray<Wanted>) => ({
  places: wanted.map(({ name, params }) => ({
    name,
    params: sync(
      Schema.encodeUnknownExit(placeOf(places, name).params)(params),
      `the params of ${name} do not match its Schema`,
    ),
  })),
});

export const readAsk = (places: Places, body: unknown): ReadonlyArray<Wanted> =>
  sync(
    Schema.decodeUnknownExit(Ask)(body),
    'the ask is not { places: [{ name, params }] }',
  ).places.map(({ name, params }) => ({
    name,
    params: sync(
      Schema.decodeUnknownExit(placeOf(places, name).params)(params),
      `the params of ${name} do not match its Schema`,
    ),
  }));

const outcomeWith =
  (direction: 'encode' | 'decode') =>
  (routes: RoutesOnWire, places: Places, line: Line): Line => {
    const { name } = line;
    const {
      took: _took,
      at: _at,
      cached: _cached,
      stale: _stale,
      ...outcome
    } = line.outcome as Outcome & {
      readonly took?: number;
      readonly at?: number;
      readonly cached?: boolean;
      readonly stale?: boolean;
    };
    const code = (schema: Codec<unknown>) => (value: unknown) =>
      direction === 'encode'
        ? Schema.encodeUnknownExit(schema)(value)
        : Schema.decodeUnknownExit(schema)(value);
    if (outcome._tag === 'Loaded')
      return {
        name,
        outcome: {
          _tag: 'Loaded',
          data: sync(
            code(placeOf(places, name).input!)(outcome.data),
            `the data of ${name} does not match its Schema`,
          ),
        },
      };
    if (outcome._tag === 'Redirect' && outcome.href === undefined)
      return {
        name,
        outcome: {
          ...outcome,
          route: sync(
            code(routes.route)(outcome.route),
            'a Redirect names no Route',
          ),
        },
      };
    return { name, outcome: outcome as Outcome };
  };

export const writeLine = outcomeWith('encode');
export const readLine = outcomeWith('decode');
