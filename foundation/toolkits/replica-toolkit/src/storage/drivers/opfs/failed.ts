import { ReplicaStorageError } from '../../../contract/index.js';

export const failed = (message: string) => (cause: unknown) =>
  cause instanceof ReplicaStorageError
    ? cause
    : new ReplicaStorageError({ message: `Could not ${message}`, cause });
