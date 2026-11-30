import { parseLoadSubsetOptions, type LoadSubsetOptions } from '@tanstack/db';

/*
 * Windows: the rows of one Collection whose `by` field reads one value. A
 * query's `where` says which it opens.
 *
 * 1. Read   an `eq` on the `by` field opens one Window; an `inArray` one per
 *           value. Anything else opens the whole Collection.
 * 2. Name   each scope, as its cursor row and its lock know it: `strategy`
 *           for the whole Collection, `walletId="7"` for one Window.
 */

/** The value a Window is opened on. */
export type WindowValue = string | number;

const isValue = (value: unknown): value is WindowValue =>
  typeof value === 'string' || typeof value === 'number';

// 1. Read
/** The Windows a query's `where` opens on `by`, or `null` for the whole Collection. */
export const windowsOf = (
  options: LoadSubsetOptions,
  by: string | undefined,
): ReadonlyArray<WindowValue> | null => {
  if (by === undefined) return null;
  let filters: ReturnType<typeof parseLoadSubsetOptions>['filters'];
  try {
    filters = parseLoadSubsetOptions(options).filters;
  } catch {
    // A filter TanStack DB cannot take apart, such as `or`, opens it whole.
    return null;
  }
  // Field references come relative to the Collection, the query's alias
  // already taken off.
  for (const filter of filters) {
    if (filter.field.length !== 1 || String(filter.field[0]) !== by) continue;
    if (filter.operator === 'eq' && isValue(filter.value))
      return [filter.value];
    if (filter.operator === 'in' && Array.isArray(filter.value))
      return [...new Set(filter.value.filter(isValue))];
  }
  return null;
};

// 2. Name
/** The whole Collection's scope. */
export const WHOLE = 'strategy';

/** A scope's id: the whole Collection's, or one Window's. */
export const scopeOf = (by: string | undefined, value: WindowValue | null) =>
  value === null || by === undefined ? WHOLE : `${by}=${JSON.stringify(value)}`;
