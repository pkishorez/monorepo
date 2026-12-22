import type {
  ActorDefinition,
  AnyHeld,
  DataDefinition,
  DataEntry,
  Own,
} from '../../actor/index.ts';
import type { Instance, Kept } from './instance.ts';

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

export const canonical = (value: unknown, what: string): string =>
  value === undefined ? '' : JSON.stringify(ordered(value, what));

export const keyFor = (
  definition: DataDefinition,
  own: Own,
  name: string,
): string =>
  definition.args
    ? canonical(definition.args(own), `the args of data "${name}"`)
    : '';

export const argsFor = (definition: DataDefinition, own: Own): unknown =>
  definition.args?.(own);

export const entryFor = (
  definition: DataDefinition,
  kept: Kept | undefined,
  key: string,
): DataEntry<unknown, unknown> =>
  kept === undefined
    ? { status: 'initial', value: definition.initial }
    : { status: kept.key === key ? 'ready' : 'changing', value: kept.value };

export const encodedOf = (
  definition: DataDefinition,
  value: unknown,
  name: string,
): string =>
  canonical(
    definition.encoding.encode(value),
    `the value of data "${name}", encoded`,
  );

export const emptyData: Readonly<Record<string, DataEntry<unknown, unknown>>> =
  Object.freeze({});

const helds = new WeakMap<ActorDefinition, WeakMap<Instance, AnyHeld>>();

export const heldFrom = (
  definition: ActorDefinition,
  own: Own,
  kept: Readonly<Record<string, Kept | undefined>> | undefined,
): AnyHeld => {
  const entries = definition.schemas.data && Object.entries(definition.data);
  return {
    model: own.model,
    state: own.state,
    props: own.props,
    data:
      !entries || entries.length === 0
        ? emptyData
        : Object.fromEntries(
            entries.map(([name, entry]) => [
              name,
              entryFor(entry, kept?.[name], keyFor(entry, own, name)),
            ]),
          ),
  };
};

export const heldOf = (
  definition: ActorDefinition,
  instance: Instance,
): AnyHeld => {
  let known = helds.get(definition);
  if (!known) helds.set(definition, (known = new WeakMap()));
  const found = known.get(instance);
  if (found) return found;
  const { model, state, props } = instance;
  const held = heldFrom(definition, { model, state, props }, instance.data);
  known.set(instance, held);
  return held;
};
