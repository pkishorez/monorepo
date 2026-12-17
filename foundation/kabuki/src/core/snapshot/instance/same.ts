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

export const sameProps = (was: unknown, now: unknown): boolean => {
  if (was === now) return true;
  if (!isPlain(was) || !isPlain(now)) return Equal.equals(was, now);
  const fields = Reflect.ownKeys(was);
  return (
    fields.length === Reflect.ownKeys(now).length &&
    fields.every(
      (field) =>
        Object.hasOwn(now, field) && Equal.equals(was[field], now[field]),
    )
  );
};
