import type { StandardSchemaV1 } from '@standard-schema/spec';
import { Schema } from 'effect';
import { describe, expect, it } from 'vitest';
import { EntityESchema } from '../entity-eschema/index.js';

const user = EntityESchema.make('User', 'id', {
  name: Schema.String,
  age: Schema.Finite,
}).build();
const evolved = EntityESchema.make('User', 'id', { name: Schema.String })
  .evolve('v2', { email: Schema.String }, (v) => ({
    ...v,
    email: 'default@example.com',
  }))
  .build();

describe('an ESchema as a Standard Schema', () => {
  it('implements the V1 interface', () => {
    const standard: StandardSchemaV1 = user;
    expect(standard['~standard'].version).toBe(1);
    expect(standard['~standard'].vendor).toBe('@kestack/std-toolkit/eschema');
    expect(typeof standard['~standard'].validate).toBe('function');
  });

  it.each([
    {
      title: 'a value with its _v',
      schema: user,
      input: { _v: 'v1', id: 'u1', name: 'Alice', age: 30 },
      value: { id: 'u1', name: 'Alice', age: 30 },
    },
    {
      title: 'a value with no _v, as the latest version',
      schema: user,
      input: { id: 'u1', name: 'Alice', age: 30 },
      value: { id: 'u1', name: 'Alice', age: 30 },
    },
    {
      title: 'a value at the latest version of an evolved schema',
      schema: evolved,
      input: { _v: 'v2', id: 'u2', name: 'Bob', email: 'bob@example.com' },
      value: { id: 'u2', name: 'Bob', email: 'bob@example.com' },
    },
  ])('accepts $title', ({ schema, input, value }) => {
    expect(schema['~standard'].validate(input)).toEqual({ value });
  });

  it.each([
    { title: 'a missing field', schema: user, input: { id: 'u1' } },
    {
      title: 'a value at an older version',
      schema: evolved,
      input: { _v: 'v1', id: 'u1', name: 'Alice' },
    },
  ])('refuses $title with its issues', ({ schema, input }) => {
    const result = schema['~standard'].validate(input);
    expect('issues' in result && (result.issues?.length ?? 0) > 0).toBe(true);
  });
});
