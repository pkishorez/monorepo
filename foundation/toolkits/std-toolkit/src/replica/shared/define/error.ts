import { Data, Schema } from 'effect';

/** What a Replica's Effects fail with, said plainly: a Store that failed, a Replica not bound, a Mutation that could not keep its answer. */
export class ReplicaError extends Data.TaggedError('ReplicaError')<{
  readonly message: string;
  readonly cause?: unknown;
}> {}

/**
 * What a Read shows in its `Failure`: a Strategy it waits on is failing.
 *
 * Plain data, so a Snapshot keeps it.
 */
export const ReplicaFailure = Schema.TaggedStruct('ReplicaFailure', {
  message: Schema.String,
});
export type ReplicaFailure = typeof ReplicaFailure.Type;
