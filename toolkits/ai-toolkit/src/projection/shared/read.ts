import type { Schema } from 'effect';
import type { Choice, Item, Reply } from './message.ts';

const TITLE = 120;

export const isObject = (
  value: unknown,
): value is { readonly [key: string]: unknown } =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

export const str = (value: unknown): string | undefined =>
  typeof value === 'string' && value.trim() !== '' ? value : undefined;

export const num = (value: unknown): number | undefined =>
  typeof value === 'number' && Number.isFinite(value) ? value : undefined;

export const field = (value: unknown, key: string): string | undefined =>
  isObject(value) ? str(value[key]) : undefined;

export const optional = <K extends string>(key: K, value: string | undefined) =>
  (value === undefined ? {} : { [key]: value }) as { [P in K]?: string };

export const oneLine = (text: string): string => {
  const line = text.trim().split('\n')[0] ?? '';
  return line.length > TITLE ? `${line.slice(0, TITLE - 1)}…` : line;
};

export const cut = (
  text: string,
  limit: number,
): { readonly text: string; readonly truncated: boolean } =>
  text.length > limit
    ? { text: text.slice(0, limit), truncated: true }
    : { text, truncated: false };

export const json = (value: unknown): Schema.Json =>
  (value ?? null) as Schema.Json;

const OTHER = '_other';

const propertiesOf = (
  schema: unknown,
): ReadonlyArray<readonly [string, { readonly [key: string]: unknown }]> => {
  const properties = isObject(schema) ? schema['properties'] : undefined;
  if (!isObject(properties)) return [];
  return Object.entries(properties).flatMap(([key, value]) =>
    isObject(value) ? [[key, value] as const] : [],
  );
};

const optionsOf = (property: {
  readonly [key: string]: unknown;
}): ReadonlyArray<Choice> => {
  const titled = property['oneOf'] ?? property['anyOf'];
  if (Array.isArray(titled))
    return titled.flatMap((option) => {
      if (!isObject(option) || typeof option['const'] !== 'string') return [];
      const description = str(option['description']);
      return [
        {
          id: option['const'],
          label: str(option['title']) ?? option['const'],
          ...(description === undefined ? {} : { description }),
        },
      ];
    });
  const values = property['enum'];
  if (!Array.isArray(values)) return [];
  const names = property['enumNames'];
  return values.flatMap((value, index) =>
    typeof value === 'string'
      ? [
          {
            id: value,
            label:
              (Array.isArray(names) ? str(names[index]) : undefined) ?? value,
          },
        ]
      : [],
  );
};

const choicesOf = (property: {
  readonly [key: string]: unknown;
}): { readonly choices: ReadonlyArray<Choice>; readonly multiple: boolean } => {
  if (property['type'] === 'boolean')
    return {
      choices: [
        { id: 'true', label: 'Yes' },
        { id: 'false', label: 'No' },
      ],
      multiple: false,
    };
  const items = property['items'];
  if (property['type'] === 'array' && isObject(items))
    return { choices: optionsOf(items), multiple: true };
  return { choices: optionsOf(property), multiple: false };
};

export const itemsOfForm = (schema: unknown): ReadonlyArray<Item> => {
  const properties = propertiesOf(schema);
  const keys = new Set(properties.map(([key]) => key));
  return properties.flatMap(([key, property]): ReadonlyArray<Item> => {
    if (key.endsWith(OTHER) && keys.has(key.slice(0, -OTHER.length))) return [];
    const { choices, multiple } = choicesOf(property);
    const text = str(property['title']) ?? str(property['description']) ?? key;
    return [
      {
        id: key,
        text,
        choices,
        multiple,
        other: choices.length === 0 || keys.has(`${key}${OTHER}`),
        secret: false,
      },
    ];
  });
};

const valueOf = (
  property: { readonly [key: string]: unknown },
  answer: { readonly choices: ReadonlyArray<string>; readonly text?: string },
): unknown => {
  const { choices } = choicesOf(property);
  if (property['type'] === 'boolean') return answer.choices[0] === 'true';
  if (property['type'] === 'array') return [...answer.choices];
  if (choices.length > 0) return answer.choices[0];
  if (property['type'] === 'number' || property['type'] === 'integer') {
    const value = Number(answer.text);
    return answer.text === undefined || !Number.isFinite(value)
      ? undefined
      : value;
  }
  return answer.text;
};

export const contentOfReply = (
  schema: unknown,
  reply: NonNullable<Reply>,
): { [key: string]: string | number | boolean | Array<string> } => {
  const content: { [key: string]: string | number | boolean | Array<string> } =
    {};
  const properties = new Map(propertiesOf(schema));
  for (const [key, property] of properties) {
    if (key.endsWith(OTHER) && properties.has(key.slice(0, -OTHER.length)))
      continue;
    const answer = reply[key];
    if (answer === undefined) continue;
    const value = valueOf(property, answer);
    if (
      typeof value === 'string' ||
      typeof value === 'number' ||
      typeof value === 'boolean' ||
      Array.isArray(value)
    )
      content[key] = value as string | number | boolean | Array<string>;
    if (properties.has(`${key}${OTHER}`) && answer.text !== undefined)
      content[`${key}${OTHER}`] = answer.text;
  }
  return content;
};
