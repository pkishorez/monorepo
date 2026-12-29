import { describe, expect, it } from '@effect/vitest';
import { Effect, Schema } from 'effect';
import { ESchema } from '../eschema/index.js';
import {
  ESchemaError,
  OutdatedVersion,
  readEncoded,
  writeEncoded,
} from '../shared/model/index.js';
import { ValueESchema } from '../value-eschema/index.js';

const count = ValueESchema.make('Count', Schema.Finite).build();
const label = ValueESchema.make('Label', Schema.String).build();
const Status = ValueESchema.make(
  'Status',
  Schema.Literals(['draft', 'published']),
)
  .evolve(
    'v2',
    Schema.Literals(['draft', 'review', 'published']),
    (value) => value,
  )
  .build();

describe('ValueESchema', () => {
  it.effect('stores a value in an envelope and reads it back', () =>
    Effect.gen(function* () {
      const stored = { _v: 'v1', _value: 42 };
      expect(yield* writeEncoded(count, 42)).toEqual(stored);
      expect(yield* readEncoded(count, stored)).toBe(42);
    }),
  );

  it.effect('reads a bare value as earliest-version data', () =>
    Effect.gen(function* () {
      const schema = ValueESchema.make('Count', Schema.String)
        .evolve('v2', Schema.Finite, (value) => Number(value))
        .build();
      expect(yield* readEncoded(schema, '42')).toBe(42);
    }),
  );

  it.effect('reads an object without _value as a bare value', () =>
    Effect.gen(function* () {
      const schema = ValueESchema.make(
        'Label',
        Schema.Struct({ value: Schema.String, colour: Schema.String }),
      ).build();
      const bare = { value: 'urgent', colour: 'red' };
      expect(yield* readEncoded(schema, bare)).toEqual(bare);
    }),
  );

  it.effect('allows _ keys below the top level', () =>
    Effect.gen(function* () {
      const schema = ValueESchema.make(
        'Payload',
        Schema.Struct({
          meta: Schema.Struct({ _source: Schema.String }),
          name: Schema.String,
        }),
      ).build();
      const value = { meta: { _source: 'import' }, name: 'Alice' };
      const stored = { _v: 'v1', _value: value };
      const decoded = yield* readEncoded(schema, stored);
      expect(decoded).toEqual(value);
      expect(yield* writeEncoded(schema, decoded)).toEqual(stored);
    }),
  );

  it.effect.each([
    {
      title: 'an envelope with extra keys',
      stored: { _v: 'v1', _value: 1, junk: 1 },
      error: ESchemaError,
      message: 'Malformed value envelope: unexpected keys junk',
    },
    {
      title: 'an envelope without a version',
      stored: { _value: 1 },
      error: ESchemaError,
      message: 'Malformed value envelope',
    },
    {
      title: 'an envelope with a non-string version',
      stored: { _v: 1, _value: 1 },
      error: ESchemaError,
      message: 'Malformed value envelope',
    },
    {
      title: 'a value that does not match its version',
      stored: { _v: 'v1', _value: 'not a number' },
      error: ESchemaError,
      message: 'Decode failed',
    },
    {
      title: 'a newer version, as OutdatedVersion',
      stored: { _v: 'v99', _value: 1 },
      error: OutdatedVersion,
      message: 'Unknown schema version: v99',
    },
  ])('refuses $title', ({ stored, error, message }) =>
    Effect.gen(function* () {
      const refused = yield* Effect.flip(readEncoded(count, stored));
      expect(refused).toBeInstanceOf(error);
      expect(refused.message).toBe(message);
    }),
  );

  it.effect('migrates the whole value from its stored version', () =>
    Effect.gen(function* () {
      const doubled = ValueESchema.make('Count', Schema.Finite)
        .evolve('v2', Schema.Finite, (value) => value * 2)
        .build();
      expect(yield* readEncoded(doubled, { _v: 'v1', _value: 21 })).toBe(42);
      expect(yield* readEncoded(Status, { _v: 'v1', _value: 'draft' })).toBe(
        'draft',
      );
      expect(yield* writeEncoded(Status, 'review')).toEqual({
        _v: 'v2',
        _value: 'review',
      });
    }),
  );

  it.effect('turns a throwing migration into an ESchemaError', () =>
    Effect.gen(function* () {
      const schema = ValueESchema.make('Count', Schema.String)
        .evolve('v2', Schema.Finite, () => {
          throw new Error('boom');
        })
        .build();
      const error = yield* Effect.flip(readEncoded(schema, '42'));
      expect(error).toBeInstanceOf(ESchemaError);
      expect(error.message).toBe('Migration to v2 failed: boom');
    }),
  );

  it.effect('keeps its own version inside another schema', () =>
    Effect.gen(function* () {
      const Ticket = ESchema.make('Ticket', {
        title: Schema.String,
        status: Status.schema,
      }).build();
      const title = 'Fix billing';
      expect(yield* writeEncoded(Ticket, { title, status: 'review' })).toEqual({
        _v: 'v1',
        title,
        status: { _v: 'v2', _value: 'review' },
      });
      expect(
        yield* readEncoded(Ticket, { _v: 'v1', title, status: 'draft' }),
        'a bare value',
      ).toEqual({ title, status: 'draft' });
      expect(
        yield* readEncoded(Ticket, {
          _v: 'v1',
          title,
          status: { _v: 'v1', _value: 'published' },
        }),
        'an envelope',
      ).toEqual({ title, status: 'published' });
    }),
  );

  it('is an Effect Schema and describes its envelope', () => {
    expect(Schema.isSchema(Status.schema)).toBe(true);
    const descriptor = count.getDescriptor();
    const version = descriptor.properties['_v'] as { enum?: string[] };
    expect(descriptor.type).toBe('object');
    expect(version.enum).toEqual(['v1']);
    expect(descriptor.properties).toHaveProperty('_value');
  });

  it('validates the migrated form as a Standard Schema', () => {
    const { validate } = label['~standard'];
    expect(validate('draft')).toEqual({ value: 'draft' });
    expect('issues' in validate({ _v: 'v1', _value: 'draft' })).toBe(true);
  });
});
