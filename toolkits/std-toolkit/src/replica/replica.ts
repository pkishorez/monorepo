import { Replica as Define } from './shared/define/index.js';
import { mutation, read } from './engine/index.js';

/*
 * Replica: local copies of the Backend on the device, read through Kabuki
 * Actors' `data`. This is where its three parts meet.
 *
 * 1. Shared  what every part speaks, running nothing: `define` says what a
 *            Replica is (its Key, Gate and Collections; the Replica it
 *            gives is a Capability), `strategy` how a scope reads the
 *            Backend (`oldToNew`, `newToOld`, `wholeList`), `store` what a Store offers.
 * 2. Engine  `Replicas.layer` binds Replicas to a Store and runs them:
 *            `Replica.read` is a TanStack DB live query an Actor's `data`
 *            reads, `Replica.mutation` an optimistic action.
 * 3. Store   where Instances are kept on this device, one database each:
 *            IndexedDB in a browser, memory in tests.
 */

/** A domain's local copy of the Backend: `make` one, `read` it, write it with a `mutation`. */
export const Replica = { make: Define.make, read, mutation };

export { OnOutdated, Replicas } from './engine/index.js';
export { newToOld, oldToNew, wholeList } from './shared/strategy/index.js';
export { ReplicaError, ReplicaFailure } from './shared/define/index.js';
export { Store } from './shared/store/index.js';
export type {
  CollectionNeeds,
  Collections,
  KeySchema,
  ReplicaId,
  ReplicaOf,
  Row,
  Strategy,
  Wire,
} from './shared/define/index.js';
export type {
  ReadData,
  ReadFollow,
  ReadResult,
  ReplicaMutation,
  ReplicaRead,
} from './engine/index.js';
