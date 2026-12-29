import { Schema } from 'effect';
import { EntityESchema } from '../entity-eschema/index.js';
import { ESchema } from '../eschema/index.js';
import type {
  AnyESchema,
  AnyEntityESchema,
  AnyEvolvingSchema,
  AnyUnkeyedESchema,
  ESchemaType,
  StructFieldsSchema,
  ValueSchema,
} from '../shared/model/index.js';
import type { AnyValueESchema } from '../shared/model/schema-model.js';
import { ValueESchema } from '../value-eschema/index.js';

declare const acceptsConcreteESchema: <
  V extends string,
  S extends StructFieldsSchema,
  N extends string,
>(
  schema: ESchema<V, S, N>,
) => void;
declare const acceptsConcreteEntityESchema: <
  N extends string,
  Id extends string,
  V extends string,
  S extends StructFieldsSchema,
>(
  schema: EntityESchema<N, Id, V, S>,
) => void;
declare const acceptsConcreteValueESchema: <
  V extends string,
  S extends ValueSchema,
>(
  schema: ValueESchema<V, S>,
) => void;
declare const acceptsAnyESchema: (schema: AnyESchema) => void;
declare const acceptsUnkeyedESchema: (schema: AnyUnkeyedESchema) => void;
declare const acceptsEntity: (schema: AnyEntityESchema) => void;
declare const acceptsValueSchema: (schema: AnyValueESchema) => void;
declare const acceptsEvolvingSchema: (schema: AnyEvolvingSchema) => void;

const base = ESchema.make('Base', { a: Schema.String }).build();
const entity = EntityESchema.make('User', 'id', { a: Schema.String }).build();
const value = ValueESchema.make('Count', Schema.Finite).build();

acceptsConcreteESchema(base);
acceptsConcreteEntityESchema(entity);
acceptsConcreteValueESchema(value);
acceptsAnyESchema(base);
acceptsAnyESchema(entity);
acceptsUnkeyedESchema(base);
acceptsValueSchema(value);
acceptsEvolvingSchema(base);
acceptsEvolvingSchema(value);

// @ts-expect-error Keyed entities cannot use singleton storage.
acceptsUnkeyedESchema(entity);
// @ts-expect-error An ESchema has no idField.
acceptsEntity(base);
// @ts-expect-error AnyESchema stays object-shaped.
acceptsAnyESchema(value);
// @ts-expect-error A ValueESchema has no fields.
void value.fields;
// @ts-expect-error A ValueESchema has no partial field map.
value.makePartial({});

const name: 'Base' = base.name;
const baseValue: ESchemaType<typeof base> = { a: 'hello' };
const entityValue: ESchemaType<typeof entity> = { id: 'u1', a: 'hello' };
const decoded: ESchemaType<typeof value> = 42;
const encoded: (typeof value)['Encoded'] = { _v: 'v1', _value: 42 };
// @ts-expect-error An encoded value carries the envelope's _v.
const invalidEncoded: (typeof value)['Encoded'] = { _value: 42 };

ValueESchema.make(
  'Payload',
  // @ts-expect-error Top-level _ fields are reserved.
  Schema.Struct({ _source: Schema.String, name: Schema.String }),
);
ValueESchema.make('Payload', Schema.String).evolve(
  'v2',
  // @ts-expect-error The rule holds for every version.
  Schema.Struct({ _v: Schema.String }),
  (previous) => ({ _v: previous }),
);

void [name, baseValue, entityValue, decoded, encoded, invalidEncoded];
