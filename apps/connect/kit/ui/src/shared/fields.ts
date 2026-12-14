import type { Fields } from '@kestack/connect-plugin-contract';

export interface FieldRow {
  readonly name: string;
  readonly label: string;
  readonly value: string;
}

interface Node {
  readonly _tag: string;
  readonly annotations?: { readonly title?: unknown } | undefined;
  readonly context?: { readonly isOptional?: boolean } | undefined;
  readonly literal?: unknown;
  readonly types?: ReadonlyArray<Node>;
  readonly propertySignatures?: ReadonlyArray<{
    readonly name: PropertyKey;
    readonly type: Node;
  }>;
}

interface HasAst {
  readonly ast: unknown;
}

const nodeOf = (schema: HasAst): Node => schema.ast as Node;

const spaced = (name: string) =>
  name
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .trim()
    .toLowerCase();

export const labelOf = (name: string, schema?: HasAst) => {
  const title =
    schema === undefined ? undefined : nodeOf(schema).annotations?.title;
  if (typeof title === 'string' && title !== '') return title;
  const words = spaced(name);
  return words === '' ? name : words[0]!.toUpperCase() + words.slice(1);
};

const MOST = 120;

const shortened = (text: string) =>
  text.length > MOST ? `${text.slice(0, MOST - 1)}…` : text;

export const valueText = (value: unknown): string => {
  if (value === null || value === undefined) return '—';
  if (typeof value === 'string') return value === '' ? '—' : shortened(value);
  if (typeof value === 'number') return value.toLocaleString();
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (Array.isArray(value))
    return value.length === 0
      ? 'None'
      : shortened(value.map((each) => valueText(each)).join(', '));
  return shortened(JSON.stringify(value));
};

export const rowsOf = (
  input: Fields | undefined,
  values: Readonly<Record<string, unknown>>,
): ReadonlyArray<FieldRow> => {
  const named = Object.entries(input ?? {});
  const known = new Set(named.map(([name]) => name));
  return [
    ...named
      .filter(([name]) => name in values)
      .map(([name, schema]) => ({
        name,
        label: labelOf(name, schema),
        value: valueText(values[name]),
      })),
    ...Object.keys(values)
      .filter((name) => !known.has(name))
      .map((name) => ({
        name,
        label: labelOf(name),
        value: valueText(values[name]),
      })),
  ];
};

const madeUp = (node: Node, name: string): unknown => {
  switch (node._tag) {
    case 'String':
      return `Example ${spaced(name) || 'text'}`;
    case 'Number':
      return 1;
    case 'Boolean':
      return true;
    case 'Literal':
      return node.literal;
    case 'Null':
      return null;
    case 'Arrays':
      return [];
    case 'Union': {
      const first =
        node.types?.find((each) => each._tag !== 'Null') ?? node.types?.[0];
      return first === undefined ? null : madeUp(first, name);
    }
    case 'Objects':
      return Object.fromEntries(
        (node.propertySignatures ?? [])
          .filter(({ type }) => type.context?.isOptional !== true)
          .map(({ name: key, type }) => [
            String(key),
            madeUp(type, String(key)),
          ]),
      );
    default:
      return null;
  }
};

export const exampleOf = (
  input: Fields | undefined,
  given: unknown,
): Readonly<Record<string, unknown>> => {
  if (given !== undefined && given !== null && typeof given === 'object')
    return given as Record<string, unknown>;
  return Object.fromEntries(
    Object.entries(input ?? {})
      .filter(([, schema]) => nodeOf(schema).context?.isOptional !== true)
      .map(([name, schema]) => [name, madeUp(nodeOf(schema), name)]),
  );
};
