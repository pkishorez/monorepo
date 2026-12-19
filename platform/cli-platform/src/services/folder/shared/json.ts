import { Option, Schema } from 'effect';
import type { JsonOptions } from '../contract/index.ts';

type Keys = { readonly [key: string]: unknown };

export interface JsonRead<T> {
  readonly value: T;
  readonly keys: Keys;
  readonly damaged: boolean;
}

const keysIn = (text: string): Keys | null => {
  try {
    const value: unknown = JSON.parse(text);
    return typeof value === 'object' && value !== null && !Array.isArray(value)
      ? (value as Keys)
      : null;
  } catch {
    return null;
  }
};

const encoded = <T>({ schema }: JsonOptions<T>, value: T) =>
  Schema.encodeUnknownSync(schema)(value) as Keys;

export const readJson = <T extends object>(
  options: JsonOptions<T>,
  text: string | null,
): JsonRead<T> => {
  const untouched = { value: options.default, keys: {} };
  if (text === null) return { ...untouched, damaged: false };
  const keys = keysIn(text);
  if (keys === null) return { ...untouched, damaged: true };
  const value = Schema.decodeUnknownOption(options.schema)({
    ...encoded(options, options.default),
    ...keys,
  });
  return Option.isSome(value)
    ? { value: value.value, keys, damaged: false }
    : { ...untouched, damaged: true };
};

export const changeJson = <T extends object>(
  options: JsonOptions<T>,
  before: JsonRead<T>,
  change: Partial<T>,
) => {
  const value: T = { ...before.value, ...change };
  const untouched = Object.entries(before.keys).filter(
    ([key]) => !Object.hasOwn(change, key),
  );
  const keys = { ...Object.fromEntries(untouched), ...encoded(options, value) };
  return { value, text: `${JSON.stringify(keys, null, 2)}\n` };
};
