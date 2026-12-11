import { Context, Duration, Schema } from 'effect';
import type { Stream } from 'effect';
import { ReplicaError } from './error.js';
import type {
  Binding,
  Bound,
  CheckedCollections,
  CollectionNeeds,
  CollectionsOptions,
  KeySchema,
  Replica as ReplicaType,
  ReplicaId,
} from './shape.js';

export const SEPARATOR = '·';

export const nameOf = (replica: string, keyText: string) =>
  keyText === '' ? replica : `${replica}${SEPARATOR}${keyText}`;

export const partsOf = (name: string) => {
  const at = name.indexOf(SEPARATOR);
  return at === -1
    ? { replica: name, key: '' }
    : { replica: name.slice(0, at), key: name.slice(at + SEPARATOR.length) };
};

const DEFAULT_GC_TIME = Duration.seconds(5);

export interface MakeOptions<K, C, RG> {
  readonly key?: KeySchema<K>;
  readonly gate?: (input: {
    readonly key: K;
  }) => Stream.Stream<boolean, never, RG>;
  readonly gcTime?: Duration.Input;
  readonly collections: C & NoInfer<CheckedCollections<K, C>>;
}

const make = <
  const Name extends string,
  const C extends CollectionsOptions,
  K = void,
  RG = never,
>(
  name: Name,
  options: MakeOptions<K, C, RG>,
): ReplicaType<Name, K, C, RG | CollectionNeeds<C>> => {
  if (name === '' || name.includes(SEPARATOR) || name.includes('/'))
    throw new Error(
      `[@kestack/std-toolkit/replica] a Replica's name must be text without "${SEPARATOR}" or "/": "${name}"`,
    );
  for (const [collection, each] of Object.entries(
    options.collections as CollectionsOptions,
  )) {
    if (
      each.by !== undefined &&
      each.sync !== undefined &&
      typeof each.sync !== 'function'
    )
      throw new Error(
        `[@kestack/std-toolkit/replica] "${name}.${collection}" opens Windows by "${each.by}": its sync is one Strategy per value, (value) => Strategy`,
      );
    if (each.by === undefined && typeof each.sync === 'function')
      throw new Error(
        `[@kestack/std-toolkit/replica] "${name}.${collection}" has no "by": its sync is one Strategy`,
      );
  }
  const key = options.key as KeySchema<unknown> | undefined;
  const keyText = key ? Schema.encodeSync(key) : () => '';
  const keyOf = key ? Schema.decodeSync(key) : () => undefined;
  const tag = Context.Service<ReplicaId<Name>, unknown>(
    `@kestack/std-toolkit/replica/${name}`,
  );
  const binding = bindingStack();
  const replica = defineAll(tag, {
    name,
    options,
    gcTime: Duration.toMillis(
      Duration.fromInputUnsafe(options.gcTime ?? DEFAULT_GC_TIME),
    ),
    keyText,
    keyOf,
    instanceName: (value: unknown) => nameOf(name, keyText(value)),
    binding,
    at: (...given: ReadonlyArray<unknown>) => {
      const bound = binding.current;
      if (bound === null)
        throw new ReplicaError({
          message: `Replica "${name}" is not bound: name it in the \`uses\` of every Read and Mutation that reads it, and give Replicas.layer([${name}, …]) in the app's Layer`,
        });
      return bound.at(keyText(given[0]));
    },
  });
  return replica as unknown as ReplicaType<Name, K, C, RG | CollectionNeeds<C>>;
};

const bindingStack = (): Binding => {
  const stack: Bound[] = [];
  return {
    get current() {
      return stack.at(-1) ?? null;
    },
    push: (bound) => {
      stack.push(bound);
      return () => {
        const at = stack.lastIndexOf(bound);
        if (at !== -1) stack.splice(at, 1);
      };
    },
  };
};

function defineAll<T extends object, P extends object>(target: T, fields: P) {
  for (const [field, value] of Object.entries(fields))
    Object.defineProperty(target, field, {
      value,
      enumerable: true,
      configurable: true,
      writable: false,
    });
  return target as T & P;
}

export const Replica = { make };
