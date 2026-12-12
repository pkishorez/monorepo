import { Replica as Define } from './shared/define/index.js';
import { mutation, read } from './engine/index.js';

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
