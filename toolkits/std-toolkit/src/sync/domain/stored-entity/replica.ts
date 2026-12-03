import { Schema } from 'effect';
import { EntityESchema, ESchema } from '../../../eschema/index.js';
import { syncStoreTable, type OpaqueValue } from './table.js';

const storedReplicaSchema = EntityESchema.make('SyncStoredReplica', 'key', {
  collection: Schema.String,
  seq: Schema.String,
  entity: ESchema.fromType<OpaqueValue>(),
}).build();

export const storedReplica = syncStoreTable
  .entity(storedReplicaSchema)
  .primary({ pk: ['collection'] })
  .index('LSI1', 'bySequence', { sk: ['seq'] })
  .build();

export type StoredReplicaValue = typeof storedReplicaSchema.Type;
