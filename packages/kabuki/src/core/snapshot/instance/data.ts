import type {
  ActorDefinition,
  AnyHeld,
  DataDefinition,
  DataEntry,
  Own,
} from '../../actor/index.ts';
import type { Instance, Kept } from './instance.ts';

/*
 * Data: what an Instance reads from outside, worked out from what its
 * Snapshot keeps. Per entry it keeps only the last value set and the key it
 * was set for; the key the Instance gives now, its args' canonical JSON, says
 * the rest:
 *
 *   nothing kept              initial    the Shape's `initial`, or `null`
 *   a value for another key   changing   that value, the previous key's
 *   a value for the same key  ready      that value
 *
 * Pure, and worked out again whenever it is read: the same Instance gives
 * the same objects.
 */

/** A JSON value with every object's keys in order, so equal values write the same text. */
const ordered = (value: unknown, what: string): unknown => {
  if (value === null || typeof value === 'string' || typeof value === 'boolean')
    return value;
  if (typeof value === 'number') {
    if (Number.isFinite(value)) return value;
  } else if (Array.isArray(value)) {
    return value.map((item) => ordered(item, what));
  } else if (typeof value === 'object') {
    const prototype = Object.getPrototypeOf(value);
    if (prototype === Object.prototype || prototype === null) {
      const record = value as Readonly<Record<string, unknown>>;
      return Object.fromEntries(
        Object.keys(record)
          .filter((key) => record[key] !== undefined)
          .sort()
          .map((key) => [key, ordered(record[key], what)]),
      );
    }
  }
  throw new TypeError(
    `[@kestack/kabuki] ${what} is not JSON-safe: ${String(value)}`,
  );
};

/** A JSON-safe value as text, its objects' keys in order: `undefined` is `''`. */
export const canonical = (value: unknown, what: string): string =>
  value === undefined ? '' : JSON.stringify(ordered(value, what));

/** The key an entry is read for now: its args' canonical JSON, `''` without `args`. */
export const keyFor = (
  definition: DataDefinition,
  own: Own,
  name: string,
): string =>
  definition.args
    ? canonical(definition.args(own), `the args of data "${name}"`)
    : '';

/** The args an entry is read with now: none without `args`. */
export const argsFor = (definition: DataDefinition, own: Own): unknown =>
  definition.args?.(own);

/** One entry as an Instance reads it, from what is kept and the key it gives now. */
export const entryFor = (
  definition: DataDefinition,
  kept: Kept | undefined,
  key: string,
): DataEntry<unknown, unknown> =>
  kept === undefined
    ? { status: 'initial', value: definition.initial }
    : { status: kept.key === key ? 'ready' : 'changing', value: kept.value };

/** A value as its entry's Schema encodes it, as canonical JSON: two values the same here are the same value. */
export const encodedOf = (
  definition: DataDefinition,
  value: unknown,
  name: string,
): string =>
  canonical(
    definition.encoding.encode(value),
    `the value of data "${name}", encoded`,
  );

const NONE: Readonly<Record<string, DataEntry<unknown, unknown>>> =
  Object.freeze({});

const helds = new WeakMap<ActorDefinition, WeakMap<Instance, AnyHeld>>();

/**
 * What an Instance holds, as its own code reads it: its Model, State and
 * Props, and each data entry worked out. The same object for the same
 * Instance.
 */
export const heldOf = (
  definition: ActorDefinition,
  instance: Instance,
): AnyHeld => {
  let known = helds.get(definition);
  if (!known) helds.set(definition, (known = new WeakMap()));
  const found = known.get(instance);
  if (found) return found;
  const { model, state, props } = instance;
  const own: Own = { model, state, props };
  const entries = Object.entries(definition.data);
  const held: AnyHeld = {
    ...own,
    data:
      entries.length === 0
        ? NONE
        : Object.fromEntries(
            entries.map(([name, entry]) => [
              name,
              entryFor(entry, instance.data?.[name], keyFor(entry, own, name)),
            ]),
          ),
  };
  known.set(instance, held);
  return held;
};
