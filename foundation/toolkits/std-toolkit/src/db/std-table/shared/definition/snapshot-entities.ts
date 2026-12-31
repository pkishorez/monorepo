import { Schema } from 'effect';
import {
  EntityESchema,
  ESchema,
  type SnapshotType,
} from '../../../../eschema/index.js';

const IndexRecord = Schema.Struct({
  name: Schema.String,
  pk: Schema.String,
  sk: Schema.String,
});

const KeyDerivationFields = {
  pk: Schema.Array(Schema.String),
  sk: Schema.Array(Schema.String),
};

const EntityRecord = Schema.Struct({
  name: Schema.String,
  kind: Schema.Literals(['keyed', 'single']),
  schema: Schema.String,
  idField: Schema.NullOr(Schema.String),
  primary: Schema.Struct(KeyDerivationFields),
  accessPatterns: Schema.Array(
    Schema.Struct({
      name: Schema.String,
      kind: Schema.Literals(['primary', 'lsi', 'gsi']),
      index: Schema.optionalKey(Schema.String),
      ...KeyDerivationFields,
    }),
  ),
});

const Shape = ESchema.fromType<SnapshotType>();

export const SnapshotRecord = ESchema.make('__snapshot', {
  logicalName: Schema.String,
  mode: Schema.Literals(['persistent', 'disposable']),
  primary: Schema.Struct({ pk: Schema.String, sk: Schema.String }),
  localSecondaryIndexes: Schema.Array(IndexRecord),
  globalSecondaryIndexes: Schema.Array(IndexRecord),
  hash: Schema.NullOr(Schema.String),
  entities: Schema.Array(EntityRecord),
}).build();

export const SnapshotVersionRecord = EntityESchema.make(
  '__snapshot_version',
  'id',
  {
    schema: Schema.String,
    version: Schema.String,
    position: Schema.Int,
    kind: Schema.Literals(['struct', 'value', 'entity']),
    idField: Schema.NullOr(Schema.String),
    shape: Shape,
  },
).build();

export type SnapshotValue = typeof SnapshotRecord.Type;
export type SnapshotEntityValue = typeof EntityRecord.Type;
export type SnapshotVersionValue = typeof SnapshotVersionRecord.Type;

export const SnapshotEntities = {
  snapshot: { name: SnapshotRecord.name, schema: SnapshotRecord },
  version: {
    name: SnapshotVersionRecord.name,
    schema: SnapshotVersionRecord,
    primary: { pk: [], sk: [SnapshotVersionRecord.idField] },
  },
} as const;
