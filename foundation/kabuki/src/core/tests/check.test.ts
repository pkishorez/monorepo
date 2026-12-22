import { Schema } from 'effect';
import { describe, expect, it } from 'vitest';
import { checkerOf } from '../actor/check.ts';

const counted = () => {
  let count = 0;
  const schema = Schema.String.check(
    Schema.makeFilter(() => {
      count++;
      return true;
    }),
  );
  return {
    schema,
    checks: (run: () => void) => {
      count = 0;
      run();
      return count;
    },
  };
};

const accepts = (run: () => void) => {
  try {
    run();
    return true;
  } catch {
    return false;
  }
};

const picker = (seed: number) => (count: number) => {
  seed = (seed * 1103515245 + 12345) & 0x7fffffff;
  return (seed >> 8) % count;
};

const leaves: ReadonlyArray<Schema.Top> = [
  Schema.String,
  Schema.NonEmptyString,
  Schema.Number,
  Schema.Int,
  Schema.Boolean,
  Schema.Null,
  Schema.Undefined,
  Schema.Literal('a'),
  Schema.Literal(1),
  Schema.Unknown,
  Schema.Never,
  Schema.BigInt,
  Schema.Date,
];

const someSchema = (
  pick: (count: number) => number,
  depth: number,
): Schema.Codec<unknown> => {
  if (depth === 0) return leaves[pick(leaves.length)] as Schema.Codec<unknown>;
  const inner = () => someSchema(pick, depth - 1);
  const field = () =>
    [
      inner,
      () => Schema.optionalKey(inner()),
      () => Schema.optional(inner()),
      () => Schema.NullOr(inner()),
    ][pick(4)]!();
  const made: ReadonlyArray<() => Schema.Top> = [
    () => Schema.Struct({ a: field(), b: field() }),
    () => Schema.Array(inner()),
    () => Schema.Union([inner(), inner()]),
    () => Schema.Union([inner(), inner()], { mode: 'oneOf' }),
    () =>
      Schema.Union([
        Schema.TaggedStruct('A', { a: field() }),
        Schema.TaggedStruct('B', { b: field() }),
      ]),
    () => Schema.Record(Schema.String, inner()),
    () => Schema.Tuple([inner(), inner()]),
    () => Schema.Struct({}),
    () => Schema.Struct({ toString: field(), a: inner() }),
  ];
  return made[pick(made.length)]!() as Schema.Codec<unknown>;
};

const plain = ['a', '', 1, 1.5, NaN, null, undefined, true, 0n, new Date(0)];

const someValue = (pick: (count: number) => number, depth: number): unknown => {
  if (depth === 0 || pick(5) === 0) return plain[pick(plain.length)];
  const inner = () => someValue(pick, depth - 1);
  const made = [
    () => [],
    () => [inner(), inner()],
    () => ({ a: inner() }),
    () => ({ a: inner(), b: inner() }),
    () => ({ _tag: 'AB'[pick(2)], a: inner(), b: inner() }),
    () => Object.create({ a: inner(), b: inner() }) as unknown,
  ];
  return made[pick(made.length)]!();
};

describe('a check', () => {
  it('accepts what the Schema accepts, whatever the Schema, the value and the one it replaces', () => {
    const pick = picker(7);
    const wrong: Array<unknown> = [];
    for (let round = 0; round < 1500; round++) {
      const schema = someSchema(pick, 1 + pick(3));
      const check = checkerOf('A')(schema);
      const decode = Schema.decodeUnknownSync(Schema.toType(schema));
      const values = Array.from({ length: 12 }, () => someValue(pick, 3));
      const valid = values.filter((value) => accepts(() => decode(value)));
      for (const value of values)
        for (const before of [undefined, ...valid.slice(0, 4)])
          if (
            accepts(() => check(value, 'it', before)) !== valid.includes(value)
          )
            wrong.push({ round, value, before });
    }
    expect(wrong).toEqual([]);
  });
});

describe('a check given the value it replaces', () => {
  it('checks only the fields that changed', () => {
    const { schema, checks } = counted();
    const check = checkerOf('A')(Schema.Struct({ a: schema, b: schema }));
    const before = { a: 'a', b: 'b' };
    expect(checks(() => check(before, 'it'))).toBe(2);
    expect(checks(() => check({ ...before, b: 'c' }, 'it', before))).toBe(1);
    expect(checks(() => check({ ...before }, 'it', before))).toBe(0);
  });

  it('checks only the items that changed or were put in', () => {
    const { schema, checks } = counted();
    const Item = Schema.Struct({ id: schema });
    const check = checkerOf('A')(
      Schema.Struct({ items: Schema.NullOr(Schema.Array(Item)) }),
    );
    const [a, b, c, d] = ['a', 'b', 'c', 'd'].map((id) => ({ id }));
    const before = { items: [a, b, c] };
    const after = (...items: ReadonlyArray<unknown>) =>
      checks(() => check({ items }, 'it', before));
    expect(after(a, d, c)).toBe(1);
    expect(after(a, b, c, d)).toBe(1);
    expect(after(d, a, b, c)).toBe(1);
    expect(after(a, d, b, c)).toBe(1);
    expect(after(b, c)).toBe(0);
    expect(after(a, c)).toBe(0);
    expect(checks(() => check({ items: null }, 'it', before))).toBe(0);
    expect(checks(() => check(before, 'it', { items: null }))).toBe(3);
  });

  it('says the same as the whole check, whatever changed', () => {
    const schemas = {
      struct: Schema.Struct({
        a: Schema.optionalKey(Schema.String),
        b: Schema.optional(Schema.String),
        c: Schema.NullOr(Schema.Struct({ n: Schema.Number })),
      }),
      list: Schema.Array(Schema.UndefinedOr(Schema.Number)),
      numbers: Schema.Array(Schema.Number),
      either: Schema.Union([
        Schema.Array(Schema.String),
        Schema.Array(Schema.Number),
      ]),
      sorted: Schema.Struct({
        from: Schema.Number,
        to: Schema.Number,
      }).check(Schema.makeFilter(({ from, to }) => from <= to)),
      record: Schema.Record(Schema.String, Schema.Number),
      tuple: Schema.Tuple([Schema.String, Schema.Number]),
    };
    const values: ReadonlyArray<unknown> = [
      { c: null },
      { a: 'a', b: undefined, c: { n: 1 } },
      { a: undefined, c: null },
      { a: 'a' },
      { c: { n: 'no' } },
      { c: [] },
      [],
      [1, 2],
      [1, 2, 3],
      [1, undefined],
      [undefined],
      ['a'],
      ['a', 1],
      [1, 'a'],
      { from: 1, to: 2 },
      { from: 3, to: 2 },
      { a: 1 },
      { a: 1, b: 'no' },
      null,
      undefined,
      'a',
    ];
    const said = (run: () => void) => {
      try {
        run();
        return 'fits';
      } catch (error) {
        return (error as Error).message;
      }
    };
    for (const schema of Object.values(schemas)) {
      const check = checkerOf('A')(schema);
      for (const before of values) {
        if (said(() => check(before, 'it')) !== 'fits') continue;
        for (const value of values)
          expect(said(() => check(value, 'it', before))).toBe(
            said(() => check(value, 'it')),
          );
      }
    }
  });
});
