import type { IDBConnection } from '../shared/database/index.js';

export const abortQuietly = (transaction: IDBTransaction) => {
  try {
    transaction.abort();
  } catch {
    return;
  }
};

const closedUnderneath = (cause: unknown) =>
  typeof cause === 'object' &&
  cause !== null &&
  'name' in cause &&
  (cause.name === 'InvalidStateError' || cause.name === 'AbortError');

export const withConnection = async <A>(
  database: IDBConnection,
  run: (connection: IDBDatabase) => Promise<A>,
): Promise<A> => {
  try {
    return await run(await database.existing());
  } catch (cause) {
    if (!closedUnderneath(cause)) throw cause;
    return run(await database.existing());
  }
};
