import { Effect } from 'effect';
import { makeIDBSetup } from './setup.js';
import type { IDBIndexDefinition, IDBUpgrade } from './upgrade.js';

export interface IDBDatabaseConfig {
  readonly databaseName: string;
  readonly indexedDB?: IDBFactory;
}

export interface IDBConnection {
  readonly compare: (left: IDBValidKey, right: IDBValidKey) => number;
  readonly open: () => Promise<IDBDatabase>;
  /** Creates the store when missing, then adds or replaces the indexes it lacks. */
  readonly setup: (
    storeName: string,
    indexes: readonly IDBIndexDefinition[],
  ) => Effect.Effect<void, unknown>;
  /**
   * Makes version changes until the database needs none of `upgrades`, one
   * at a time across every setup on this connection.
   */
  readonly upgrade: (
    upgrades: readonly IDBUpgrade[],
  ) => Effect.Effect<void, unknown>;
}

const connections = new WeakMap<IDBFactory, Map<string, IDBConnection>>();
const defaultConnections = new Map<string, IDBConnection>();

const resolveFactory = (configuration: IDBDatabaseConfig) => {
  const factory = configuration.indexedDB ?? globalThis.indexedDB;
  if (factory === undefined)
    throw new Error('IndexedDB is not available in this environment');
  return factory;
};

// How long an upgrade waits on the connections it is blocked by.
const BLOCKED_FOR = 3000;

const openDatabase = (
  factory: IDBFactory,
  name: string,
  version?: number,
  upgrade?: (database: IDBDatabase, transaction: IDBTransaction) => void,
  onVersionChange?: (database: IDBDatabase) => void,
) =>
  new Promise<IDBDatabase>((resolve, reject) => {
    let settled = false;
    const fail = (cause: unknown) => {
      if (settled) return;
      settled = true;
      reject(cause);
    };
    const request =
      version === undefined ? factory.open(name) : factory.open(name, version);
    request.onerror = () => fail(request.error);
    // Blocked is often only for a moment: a connection still opening at the
    // old version closes once it sees the version change. Only one that
    // stays open (another tab that never lets go) fails the open.
    request.onblocked = () =>
      setTimeout(
        () => fail(new Error(`IndexedDB database "${name}" is blocked`)),
        BLOCKED_FOR,
      );
    request.onupgradeneeded = () => {
      const transaction = request.transaction;
      if (transaction === null)
        return fail(
          new Error(`IndexedDB upgrade for "${name}" has no transaction`),
        );
      try {
        upgrade?.(request.result, transaction);
      } catch (cause) {
        transaction.abort();
        fail(cause);
      }
    };
    request.onsuccess = () => {
      const database = request.result;
      if (settled) {
        database.close();
        return;
      }
      settled = true;
      database.onversionchange = () => {
        database.close();
        onVersionChange?.(database);
      };
      resolve(database);
    };
  });

const isVersionError = (cause: unknown) =>
  typeof cause === 'object' &&
  cause !== null &&
  'name' in cause &&
  cause.name === 'VersionError';

const makeConnection = (configuration: IDBDatabaseConfig): IDBConnection => {
  let current: Promise<IDBDatabase> | undefined;
  let generation = 0;
  const open = (
    version?: number,
    upgrade?: Parameters<typeof openDatabase>[3],
  ) => {
    const factory = resolveFactory(configuration);
    const openedGeneration = ++generation;
    const invalidate = () => {
      if (generation === openedGeneration) current = undefined;
    };
    const opened = openDatabase(
      factory,
      configuration.databaseName,
      version,
      upgrade,
      invalidate,
    );
    const cached = opened.catch((cause) => {
      if (generation === openedGeneration) current = undefined;
      throw cause;
    });
    current = cached;
    return cached;
  };
  const getCurrent = () => current ?? open();
  const setup = makeIDBSetup({
    open: getCurrent,
    upgrade: (version, onUpgrade) => {
      const upgraded = open(version, onUpgrade).catch((cause) => {
        if (isVersionError(cause)) return open();
        throw cause;
      });
      current = upgraded;
      return upgraded;
    },
  });

  const attempt = <A>(run: () => Promise<A>) =>
    Effect.tryPromise({ try: run, catch: (cause) => cause });

  return {
    compare: (left, right) => resolveFactory(configuration).cmp(left, right),
    open: getCurrent,
    setup: (storeName, indexes) =>
      attempt(() => setup.setup(storeName, indexes)),
    upgrade: (upgrades) => attempt(() => setup.upgrade(upgrades)),
  };
};

export const makeIDBDatabase = (
  configuration: IDBDatabaseConfig,
): IDBConnection => {
  if (configuration.indexedDB === undefined) {
    const existing = defaultConnections.get(configuration.databaseName);
    if (existing !== undefined) return existing;
    const connection = makeConnection(configuration);
    defaultConnections.set(configuration.databaseName, connection);
    return connection;
  }

  let factoryConnections = connections.get(configuration.indexedDB);
  if (factoryConnections === undefined) {
    factoryConnections = new Map();
    connections.set(configuration.indexedDB, factoryConnections);
  }
  const existing = factoryConnections.get(configuration.databaseName);
  if (existing !== undefined) return existing;

  const connection = makeConnection(configuration);
  factoryConnections.set(configuration.databaseName, connection);
  return connection;
};
