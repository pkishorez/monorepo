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
  let more = 0;
  for (const field in now) if (Object.hasOwn(now, field)) more++;
  for (const field in was) {
    if (!Object.hasOwn(was, field)) continue;
    if (!Object.hasOwn(now, field)) return false;
    const before = was[field];
    const after = now[field];
    if (before !== after && !Equal.equals(before, after)) return false;
    more--;
  }
  return more === 0;
};
