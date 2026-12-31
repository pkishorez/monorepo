import type { IDBConnection } from '../shared/database/index.js';

export const abortQuietly = (transaction: IDBTransaction) => {
  try {
    transaction.abort();
  } catch {
    return;
  }
};

const isNamed = (cause: unknown, name: string) =>
  typeof cause === 'object' &&
  cause !== null &&
  'name' in cause &&
  cause.name === name;

const isClosedUnderneath = (cause: unknown) =>
  isNamed(cause, 'InvalidStateError') || isNamed(cause, 'AbortError');

export const withConnection = async <A>(
  database: IDBConnection,
  run: (connection: IDBDatabase) => Promise<A>,
): Promise<A> => {
  const attempt = async () => run(await database.existing());
  try {
    return await attempt().catch((cause) => {
      if (isClosedUnderneath(cause)) return attempt();
      throw cause;
    });
  } catch (cause) {
    if (isNamed(cause, 'NotFoundError'))
      throw new Error(
        `IndexedDB database "${database.name}" does not hold this table yet. Run IDB.setup before the table is used.`,
        { cause },
      );
    throw cause;
  }
};
