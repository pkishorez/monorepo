export type Keys = Readonly<Record<string, string>>;

export type Selector = Readonly<Record<string, string | ReadonlyArray<string>>>;

export const canonical = (value: unknown): string =>
  JSON.stringify(value, (_key, field: unknown) =>
    field !== null && typeof field === 'object' && !Array.isArray(field)
      ? Object.fromEntries(
          Object.entries(field).sort(([left], [right]) =>
            left < right ? -1 : left > right ? 1 : 0,
          ),
        )
      : field,
  );

export const fits = (selector: Selector, keys: Keys): boolean =>
  Object.entries(selector).every(([name, wanted]) =>
    typeof wanted === 'string'
      ? keys[name] === wanted
      : wanted.includes(keys[name] ?? ''),
  );

export const keysOfRow = (names: ReadonlyArray<string>, row: object): Keys =>
  Object.fromEntries(
    names.map((name) => [
      name,
      String((row as Record<string, unknown>)[`$${name}`] ?? ''),
    ]),
  );

export const groupKeyOf = (path: string, id: string): string => `${path}|${id}`;
