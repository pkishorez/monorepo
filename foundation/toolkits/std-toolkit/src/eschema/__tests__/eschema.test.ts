import { describe, expect, it } from '@effect/vitest';
import { Effect, Schema } from 'effect';
import { EntityESchema } from '../entity-eschema/index.js';
import { ESchema } from '../eschema/index.js';
import {
  ESchemaError,
  OutdatedVersion,
  readEncoded,
  writeEncoded,
  type AnyESchema,
} from '../shared/model/index.js';

const doc = ESchema.make('Doc', { a: Schema.String }).build();
const user = EntityESchema.make('User', 'id', { name: Schema.String }).build();
const counter = ESchema.make('Counter', {
  name: Schema.String,
  count: Schema.Finite,
}).build();
const entityCounter = EntityESchema.make('Test', 'id', {
  name: Schema.String,
  count: Schema.Finite,
}).build();
const evolved = EntityESchema.make('Test', 'id', { a: Schema.String })
  .evolve('v2', { b: Schema.Finite }, (v) => ({ ...v, b: 0 }))
  .build();
const chain = ESchema.make('Item', { a: Schema.String })
  .evolve('v2', { b: Schema.String }, (v) => ({ ...v, b: 'added' }))
  .evolve('v3', { c: Schema.Finite }, (v) => ({ ...v, c: 0 }))
  .build();
const entityChain = EntityESchema.make('Test', 'id', { a: Schema.String })
  .evolve('v2', { b: Schema.String }, (v) => ({ ...v, b: 'from-v1' }))
  .evolve('v3', { c: Schema.Finite }, (v) => ({ ...v, c: 100 }))
  .build();

interface ReadCase {
  readonly title: string;
  readonly schema: AnyESchema;
  readonly stored: object;
  readonly value: object;
}

const reads: readonly ReadCase[] = [
  {
    title: 'v1 data',
    schema: counter,
    stored: { _v: 'v1', name: 'foo', count: 10 },
    value: { name: 'foo', count: 10 },
  },
  {
    title: 'v1 entity data',
    schema: entityCounter,
    stored: { _v: 'v1', id: 't1', name: 'foo', count: 10 },
    value: { id: 't1', name: 'foo', count: 10 },
  },
  {
    title: 'data with no _v, as v1',
    schema: doc,
    stored: { a: 'hello' },
    value: { a: 'hello' },
  },
  {
    title: 'entity data with no _v, as v1',
    schema: user,
    stored: { id: 'u1', name: 'Alice' },
    value: { id: 'u1', name: 'Alice' },
  },
  {
    title: 'literals, unions with null and numbers',
    schema: EntityESchema.make('Complex', 'id', {
      count: Schema.Finite,
      tag: Schema.Literals(['a', 'b']),
      nullable: Schema.NullOr(Schema.String),
    }).build(),
    stored: { _v: 'v1', id: 'c1', count: 42, tag: 'a', nullable: null },
    value: { id: 'c1', count: 42, tag: 'a', nullable: null },
  },
  {
    title: 'v1 → v2',
    schema: ESchema.make('Item', { a: Schema.String })
      .evolve('v2', { b: Schema.Finite }, (v) => ({ ...v, b: 42 }))
      .build(),
    stored: { _v: 'v1', a: 'hello' },
    value: { a: 'hello', b: 42 },
  },
  {
    title: 'an entity v1 → v2',
    schema: EntityESchema.make('Test', 'id', { a: Schema.Finite })
      .evolve('v2', { b: Schema.String }, (v) => ({ ...v, b: 'added' }))
      .build(),
    stored: { _v: 'v1', id: 't1', a: 42 },
    value: { id: 't1', a: 42, b: 'added' },
  },
  {
    title: 'the latest version without running migrations',
    schema: EntityESchema.make('Test', 'id', { a: Schema.String })
      .evolve('v2', { b: Schema.String }, (v) => ({
        ...v,
        b: 'should not appear',
      }))
      .build(),
    stored: { _v: 'v2', id: 't1', a: 'hello', b: 'world' },
    value: { id: 't1', a: 'hello', b: 'world' },
  },
  {
    title: 'v1 → v2 → v3',
    schema: chain,
    stored: { _v: 'v1', a: 'x' },
    value: { a: 'x', b: 'added', c: 0 },
  },
  {
    title: 'v2 → v3',
    schema: chain,
    stored: { _v: 'v2', a: 'x', b: 'y' },
    value: { a: 'x', b: 'y', c: 0 },
  },
  {
    title: 'v3 as it is',
    schema: chain,
    stored: { _v: 'v3', a: 'x', b: 'y', c: 9 },
    value: { a: 'x', b: 'y', c: 9 },
  },
  {
    title: 'an entity v1 → v2 → v3',
    schema: entityChain,
    stored: { _v: 'v1', id: 't1', a: 'hello' },
    value: { id: 't1', a: 'hello', b: 'from-v1', c: 100 },
  },
  {
    title: 'an entity v2 → v3',
    schema: entityChain,
    stored: { _v: 'v2', id: 't1', a: 'hello', b: 'existing' },
    value: { id: 't1', a: 'hello', b: 'existing', c: 100 },
  },
  {
    title: 'an entity v3 as it is',
    schema: entityChain,
    stored: { _v: 'v3', id: 't1', a: 'hello', b: 'existing', c: 999 },
    value: { id: 't1', a: 'hello', b: 'existing', c: 999 },
  },
  {
    title: 'a removed field',
    schema: ESchema.make('Item', { a: Schema.String, b: Schema.String })
      .evolve('v2', { b: null }, (v) => ({ a: v.a }))
      .build(),
    stored: { _v: 'v1', a: 'keep', b: 'drop' },
    value: { a: 'keep' },
  },
  {
    title: 'a removed entity field',
    schema: EntityESchema.make('Test', 'id', {
      a: Schema.String,
      b: Schema.String,
    })
      .evolve('v2', { b: null }, (v) => ({ id: v.id, a: v.a }))
      .build(),
    stored: { _v: 'v1', id: 't1', a: 'keep', b: 'drop' },
    value: { id: 't1', a: 'keep' },
  },
  {
    title: 'two fields joined into one',
    schema: EntityESchema.make('Test', 'id', {
      firstName: Schema.String,
      lastName: Schema.String,
    })
      .evolve(
        'v2',
        { firstName: null, lastName: null, fullName: Schema.String },
        (v) => ({ id: v.id, fullName: `${v.firstName} ${v.lastName}` }),
      )
      .build(),
    stored: { _v: 'v1', id: 't1', firstName: 'John', lastName: 'Doe' },
    value: { id: 't1', fullName: 'John Doe' },
  },
];

describe('readEncoded', () => {
  it.effect('reads every stored shape in the latest one', () =>
    Effect.gen(function* () {
      for (const { title, schema, stored, value } of reads)
        expect(yield* readEncoded(schema, stored), title).toEqual(value);
    }),
  );

  it.effect.each([
    { title: 'a plain schema', schema: doc, stored: { _v: 'v99', a: 'hello' } },
    {
      title: 'an entity schema',
      schema: user,
      stored: { _v: 'v99', id: 't1', name: 'hello' },
    },
  ])('fails with OutdatedVersion on a newer version of $title', (row) =>
    Effect.gen(function* () {
      const error = yield* Effect.flip(
        readEncoded(row.schema as AnyESchema, row.stored),
      );
      expect(error).toBeInstanceOf(OutdatedVersion);
      expect(error.message).toBe('Unknown schema version: v99');
    }),
  );

  it.effect('turns a throwing migration into an ESchemaError', () =>
    Effect.gen(function* () {
      const schema = EntityESchema.make('Test', 'id', { a: Schema.String })
        .evolve('v2', { b: Schema.String }, () => {
          throw new Error('boom');
        })
        .build();
      const error = yield* Effect.flip(
        readEncoded(schema, { _v: 'v1', id: 't1', a: 'hello' }),
      );
      expect(error).toBeInstanceOf(ESchemaError);
      expect(error.message).toBe('Migration to v2 failed: boom');
    }),
  );
});

describe('writeEncoded', () => {
  it.effect('writes the latest version with its _v', () =>
    Effect.gen(function* () {
      expect(yield* writeEncoded(doc, { a: 'Alice' }), 'plain').toEqual({
        _v: 'v1',
        a: 'Alice',
      });
      expect(
        yield* writeEncoded(user, { id: 'u1', name: 'Alice' }),
        'entity',
      ).toEqual({ _v: 'v1', id: 'u1', name: 'Alice' });
      expect(
        yield* writeEncoded(evolved, { id: 't1', a: 'hello', b: 123 }),
        'evolved entity',
      ).toEqual({ _v: 'v2', id: 't1', a: 'hello', b: 123 });
    }),
  );

  it.effect('replaces a _v given in the value', () =>
    Effect.gen(function* () {
      const value = { _v: 'old', id: 't1', name: 'test' };
      expect(yield* writeEncoded(user, value)).toEqual({
        _v: 'v1',
        id: 't1',
        name: 'test',
      });
    }),
  );

  it.effect('reads back what it wrote, and writes back what it read', () =>
    Effect.gen(function* () {
      const plain = { name: 'test', count: 42 };
      expect(
        yield* readEncoded(counter, yield* writeEncoded(counter, plain)),
        'plain',
      ).toEqual(plain);
      const entity = { id: 't1', name: 'test', count: 42 };
      expect(
        yield* readEncoded(
          entityCounter,
          yield* writeEncoded(entityCounter, entity),
        ),
        'entity',
      ).toEqual(entity);
      const stored = { _v: 'v1', id: 't1', name: 'test', count: 123 };
      expect(
        yield* writeEncoded(
          entityCounter,
          yield* readEncoded(entityCounter, stored),
        ),
        'stored entity',
      ).toEqual(stored);
    }),
  );

  it.effect('keeps the id a plain string', () =>
    Effect.gen(function* () {
      const encoded = yield* writeEncoded(user, { id: 'u1', name: 'Alice' });
      expect(encoded.id).toBe('u1');
      const again = yield* writeEncoded(user, { id: encoded.id, name: 'Bob' });
      expect(again.id).toBe('u1');
    }),
  );
});

describe('a built schema', () => {
  it('names its id field', () => {
    const custom = EntityESchema.make('User', 'userId', {
      name: Schema.String,
    }).build();
    expect(user.idField).toBe('id');
    expect(custom.idField).toBe('userId');
    expect(Object.keys(custom.fields)).toContain('userId');
  });

  it('has the fields of its latest version', () => {
    expect(Object.keys(counter.fields).sort()).toEqual(['count', 'name']);
    expect(Object.keys(user.fields)).toEqual(['name', 'id']);
    expect(Object.keys(evolved.fields).sort()).toEqual(['a', 'b', 'id']);
  });

  it('is an Effect Schema that reads old versions and writes the latest', () => {
    const { schema } = ESchema.make('Doc', { a: Schema.String })
      .evolve('v2', { b: Schema.String }, (v) => ({ ...v, b: '' }))
      .build();
    expect(Schema.decodeUnknownSync(schema)({ _v: 'v1', a: 'x' })).toEqual({
      a: 'x',
      b: '',
    });
    expect(Schema.encodeSync(schema)({ a: 'x', b: 'y' })).toEqual({
      a: 'x',
      b: 'y',
      _v: 'v2',
    });
    expect(Schema.encodeSync(user.schema)({ name: 'x', id: '1' })).toEqual({
      name: 'x',
      id: '1',
      _v: 'v1',
    });
  });

  it('describes its latest version as JSON Schema', () => {
    for (const { schema, properties, version } of [
      { schema: doc, properties: ['_v', 'a'], version: 'v1' },
      {
        schema: entityCounter,
        properties: ['_v', 'count', 'id', 'name'],
        version: 'v1',
      },
      { schema: evolved, properties: ['_v', 'a', 'b', 'id'], version: 'v2' },
    ]) {
      const descriptor = schema.getDescriptor();
      const versionSchema = descriptor.properties['_v'] as { enum?: string[] };
      const label = `${schema.name}@${version}`;
      expect(descriptor.type, label).toBe('object');
      expect(Object.keys(descriptor.properties).sort(), label).toEqual(
        properties,
      );
      expect(versionSchema.enum, label).toEqual([version]);
    }
  });

  it('is its own class: an entity schema is no ESchema', () => {
    expect(doc).toBeInstanceOf(ESchema);
    expect(user).toBeInstanceOf(EntityESchema);
    expect(user).not.toBeInstanceOf(ESchema);
  });
});

it.effect('fromType passes unknown values through as the asked type', () =>
  Effect.gen(function* () {
    type ExternalShape = {
      readonly expression: readonly [string, readonly unknown[]];
    };
    const External = ESchema.fromType<ExternalShape>();
    const input = { expression: ['val', ['path']] as const };
    const decoded = yield* Schema.decodeUnknownEffect(External)(input);
    const encoded = yield* Schema.encodeEffect(External)(decoded);
    expect(decoded.expression[0]).toBe('val');
    expect(encoded).toBe(input);
  }),
);
