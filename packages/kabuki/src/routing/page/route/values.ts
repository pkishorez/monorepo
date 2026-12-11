import { Schema } from 'effect';
import type { AnyNode, Children, Codec, Fields, Value } from './node.ts';

const fieldsOf = (node: AnyNode): Fields => ({
  ...node.params,
  ...node.search,
  ...(Object.keys(node.children).length > 0
    ? { page: Schema.optionalKey(levelSchema(node.children, false)) }
    : {}),
});

const cache = new WeakMap<object, Codec<unknown>>();
export const levelSchema = (
  children: Children,
  root: boolean,
): Codec<unknown> => {
  if (!root && cache.has(children)) return cache.get(children)!;
  const schema = Schema.TaggedUnion({
    ...Object.fromEntries(
      Object.entries(children).map(([tag, node]) => [tag, fieldsOf(node)]),
    ),
    ...(root ? { NotFound: { path: Schema.String } } : {}),
  }) as unknown as Codec<unknown>;
  if (!root) cache.set(children, schema);
  return schema;
};

export const pick = (
  fields: Fields,
  value: Value | undefined,
): Record<string, unknown> =>
  Object.fromEntries(
    Object.keys(fields)
      .filter((key) => value?.[key] !== undefined)
      .map((key) => [key, value![key]]),
  );

export const paramsKey = (node: AnyNode, value: Value): string =>
  JSON.stringify(Object.keys(node.params).map((key) => value[key]));

export const valueAt = (
  route: Value | null | undefined,
  at: ReadonlyArray<string>,
): Value | undefined => {
  let value = route ?? undefined;
  for (const tag of at)
    value = value?._tag === tag ? (value.page as Value | undefined) : undefined;
  return value;
};
