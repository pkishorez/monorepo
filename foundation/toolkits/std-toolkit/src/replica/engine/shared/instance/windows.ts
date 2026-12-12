import { parseLoadSubsetOptions, type LoadSubsetOptions } from '@tanstack/db';

export type WindowValue = string | number;

const isValue = (value: unknown): value is WindowValue =>
  typeof value === 'string' || typeof value === 'number';

export const windowsOf = (
  options: LoadSubsetOptions,
  by: string | undefined,
): ReadonlyArray<WindowValue> | null => {
  if (by === undefined) return null;
  let filters: ReturnType<typeof parseLoadSubsetOptions>['filters'];
  try {
    filters = parseLoadSubsetOptions(options).filters;
  } catch {
    return null;
  }
  for (const filter of filters) {
    if (filter.field.length !== 1 || String(filter.field[0]) !== by) continue;
    if (filter.operator === 'eq' && isValue(filter.value))
      return [filter.value];
    if (filter.operator === 'in' && Array.isArray(filter.value))
      return [...new Set(filter.value.filter(isValue))];
  }
  return null;
};

export const WHOLE = 'strategy';

export const scopeOf = (by: string | undefined, value: WindowValue | null) =>
  value === null || by === undefined ? WHOLE : `${by}=${JSON.stringify(value)}`;
