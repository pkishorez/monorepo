import { Schema } from 'effect';

export const SemVer = Schema.String.check(
  Schema.isPattern(/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/),
);

const partsOf = (version: string) => {
  const [core = '', pre] = version.trim().replace(/^v/, '').split('-', 2);
  return {
    numbers: core.split('.').map((part) => Number.parseInt(part, 10) || 0),
    pre: pre !== undefined,
  };
};

const olderThan = (version: string, than: string) => {
  const a = partsOf(version);
  const b = partsOf(than);
  for (let at = 0; at < Math.max(a.numbers.length, b.numbers.length); at++) {
    const x = a.numbers[at] ?? 0;
    const y = b.numbers[at] ?? 0;
    if (x !== y) return x < y;
  }
  return a.pre && !b.pre;
};

export const belowMinimum = (version: string, minimum: string | null) =>
  minimum !== null && olderThan(version, minimum);
