import { Equal } from 'effect';

type Plain = Readonly<Record<PropertyKey, unknown>>;

const isPlain = (value: unknown): value is Plain => {
  if (typeof value !== 'object' || value === null) return false;
  const prototype = Object.getPrototypeOf(value);
  return (
    (prototype === Object.prototype || prototype === null) &&
    !(Equal.symbol in value)
  );
};

const sameFields = (
  fieldsOf: (value: Plain) => ReadonlyArray<PropertyKey>,
  was: Plain,
  now: Plain,
): boolean => {
  const fields = fieldsOf(was);
  return (
    fields.length === fieldsOf(now).length &&
    fields.every(
      (field) =>
        Object.hasOwn(now, field) &&
        (was[field] === now[field] || Equal.equals(was[field], now[field])),
    )
  );
};

export const sameProps = (was: unknown, now: unknown): boolean => {
  if (was === now) return true;
  if (!isPlain(was) || !isPlain(now)) return Equal.equals(was, now);
  return (
    sameFields(Object.keys, was, now) &&
    sameFields(Object.getOwnPropertySymbols, was, now)
  );
};
