import { Effect } from 'effect';
import type {
  EvaluateAsked,
  Evaluated,
} from '../../../../server/rpc/session/contract/index.ts';

const DEEPEST = 6;
const MOST_ENTRIES = 100;
const MOST_PARTS = 2_000;
const LONGEST_TEXT = 10_000;

type Json =
  | string
  | number
  | boolean
  | null
  | ReadonlyArray<Json>
  | { readonly [key: string]: Json };

const AsyncFunction = Object.getPrototypeOf(async () => {}).constructor as new (
  body: string,
) => () => Promise<unknown>;

const compiled = (code: string) => {
  try {
    return new AsyncFunction(`return (${code}\n);`);
  } catch (error) {
    if (error instanceof SyntaxError) return new AsyncFunction(code);
    throw error;
  }
};

const isElement = (value: object): value is Element =>
  typeof globalThis.Element === 'function' && value instanceof Element;

const isNode = (value: object): value is Node =>
  typeof globalThis.Node === 'function' && value instanceof Node;

const elementText = (element: Element) =>
  `<${element.tagName.toLowerCase()}${element.id === '' ? '' : `#${element.id}`}${[
    ...element.classList,
  ]
    .map((one) => `.${one}`)
    .join('')}>`;

const textOf = (value: string) =>
  value.length > LONGEST_TEXT
    ? `${value.slice(0, LONGEST_TEXT)}… ${value.length - LONGEST_TEXT} more characters`
    : value;

export const jsonSafe = (value: unknown): Json => {
  const seen = new WeakSet<object>();
  let parts = 0;
  const entries = (
    all: ReadonlyArray<readonly [string, unknown]>,
    depth: number,
  ) => {
    const kept = all
      .slice(0, MOST_ENTRIES)
      .map(([key, one]) => [key, safe(one, depth + 1)] as const);
    return all.length > MOST_ENTRIES
      ? [...kept, ['…', `${all.length - MOST_ENTRIES} more`] as const]
      : kept;
  };
  const items = (all: ReadonlyArray<unknown>, depth: number): Array<Json> => {
    const kept = all.slice(0, MOST_ENTRIES).map((one) => safe(one, depth + 1));
    return all.length > MOST_ENTRIES
      ? [...kept, `… ${all.length - MOST_ENTRIES} more`]
      : kept;
  };
  const safe = (one: unknown, depth: number): Json => {
    parts++;
    if (one === null || typeof one === 'boolean') return one;
    if (typeof one === 'string') return textOf(one);
    if (typeof one === 'number')
      return Number.isFinite(one) ? one : String(one);
    if (typeof one === 'undefined') return 'undefined';
    if (typeof one === 'bigint') return `${one}n`;
    if (typeof one === 'symbol') return one.toString();
    if (typeof one === 'function')
      return `[Function${one.name === '' ? '' : ` ${one.name}`}]`;
    if (one instanceof Error) return `${one}`;
    if (one instanceof Date)
      return Number.isNaN(one.getTime()) ? 'Invalid Date' : one.toISOString();
    if (one instanceof RegExp) return `${one}`;
    if (isElement(one)) return elementText(one);
    if (isNode(one)) return `[${one.nodeName}]`;
    if (seen.has(one)) return '[Circular]';
    if (depth >= DEEPEST || parts > MOST_PARTS) return '[…]';
    seen.add(one);
    try {
      if (Array.isArray(one)) return items(one, depth);
      if (one instanceof Set) return items([...one], depth);
      if (one instanceof Map) return items([...one], depth);
      return Object.fromEntries(entries(Object.entries(one), depth));
    } finally {
      seen.delete(one);
    }
  };
  return safe(value, 0);
};

const LIMIT = '10 seconds';

const thrown = (cause: unknown): Evaluated => ({
  error:
    cause instanceof Error
      ? {
          message: `${cause.name}: ${cause.message}`,
          ...(cause.stack === undefined ? {} : { stack: cause.stack }),
        }
      : {
          message:
            typeof cause === 'string' ? cause : JSON.stringify(jsonSafe(cause)),
        },
});

export const evaluateIn = ({ code }: EvaluateAsked): Effect.Effect<Evaluated> =>
  Effect.tryPromise({
    try: async (): Promise<Evaluated> => ({
      value: jsonSafe(await compiled(code)()),
    }),
    catch: thrown,
  }).pipe(
    Effect.catch(Effect.succeed),
    Effect.timeoutOrElse({
      duration: LIMIT,
      orElse: () =>
        Effect.succeed({ error: { message: 'timed out after 10 s' } }),
    }),
  );
