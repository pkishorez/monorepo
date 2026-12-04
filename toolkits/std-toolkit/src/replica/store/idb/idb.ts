import { Effect } from 'effect';
import type { Entity } from '../../../core/index.js';
import { IDB } from '../../../db/idb/index.js';
import {
  channelOver,
  makeStore,
  type Channel,
  type Lock,
} from '../../shared/store/index.js';
import { webLocks, type BrowserLockManager } from './web-locks.js';

/*
 * The Store in IndexedDB, shared by a browser's tabs: one database per
 * Instance, named `<name>/<replica>·<key>`; every write heard in every tab
 * through a BroadcastChannel named as the StdTable's own Broadcaster names
 * it; and a Web Lock per scope a Strategy fetches. A browser without one of
 * them goes without: every tab fetches, or no tab hears the others.
 *
 * Two Stores with different names, such as one per Account, never meet:
 * their databases, channels and locks are all named under their own.
 */

type BroadcastChannelLike = {
  postMessage(message: unknown): void;
  onmessage: ((event: { data: unknown }) => void) | null;
  close(): void;
};

type Globals = {
  readonly navigator?: { readonly locks?: BrowserLockManager };
  readonly BroadcastChannel?: new (name: string) => BroadcastChannelLike;
  readonly indexedDB?: IDBFactory;
};

export interface IdbOptions {
  /**
   * What every database of this Store is named under: `replica` unless
   * given, such as `replica-<accountId>` for one Store per Account. No other
   * Store's name may start with it and a `/`, since this Store lists and
   * prunes everything under it.
   */
  readonly name?: string;
}

const factory = (): IDBFactory => {
  const found = (globalThis as Globals).indexedDB;
  if (found === undefined)
    throw new Error(
      '[@kestack/std-toolkit/replica] IndexedDB is not available here',
    );
  return found;
};

const everyoneFetches: Lock = (_name, effect) => effect;

/** The channel the StdTable's `sharedBroadcaster(database)` uses too. */
const channelName = (database: string) => `std-toolkit/broadcaster/${database}`;

const broadcastChannel = (database: string): Channel => {
  const Channel = (globalThis as Globals).BroadcastChannel;
  if (Channel === undefined)
    return channelOver({ send: () => {}, receive: () => {}, close: () => {} });
  const opened = new Channel(channelName(database));
  return channelOver({
    send: (entities) => opened.postMessage(entities),
    receive: (heard) => {
      opened.onmessage = (event) =>
        heard(event.data as ReadonlyArray<Entity<any>>);
    },
    close: () => opened.close(),
  });
};

/** Removals between tabs, on one channel per Store. */
const removals = (name: string) => {
  const Channel = (globalThis as Globals).BroadcastChannel;
  const topic = `std-toolkit/replica/${name}#removed`;
  return {
    tell: (database: string) => {
      if (Channel === undefined) return;
      // Closed straight away: a posted message is still delivered, and an
      // open channel keeps a Node process alive.
      const channel = new Channel(topic);
      channel.postMessage(database);
      channel.close();
    },
    listen: (heard: (database: string) => void) => {
      if (Channel === undefined) return;
      const channel = new Channel(topic);
      channel.onmessage = (event) => heard(String(event.data));
      // Node keeps a process alive while a channel is open; a browser does not care.
      (channel as { unref?: () => void }).unref?.();
    },
  };
};

const idb = (options: IdbOptions = {}) => {
  const name = options.name ?? 'replica';
  const locks = (globalThis as Globals).navigator?.locks;
  return makeStore({
    name,
    table: (database, table) =>
      IDB.bind(table, {
        database: IDB.database({ databaseName: database }),
        // A local copy of the Backend: refetched when a change wipes it.
        mode: 'disposable',
      }).layer,
    channel: broadcastChannel,
    lock: locks ? webLocks(locks) : everyoneFetches,
    databases: Effect.tryPromise(() => factory().databases()).pipe(
      Effect.map((databases) =>
        databases.flatMap(({ name }) => (name === undefined ? [] : [name])),
      ),
    ),
    // Open connections close themselves on the version change a delete
    // raises, so the request completes rather than staying blocked.
    destroy: (database) =>
      Effect.callback<void, unknown>((resume) => {
        const request = factory().deleteDatabase(database);
        request.onsuccess = () => resume(Effect.void);
        request.onerror = () => resume(Effect.fail(request.error));
      }),
    removals: removals(name),
  });
};

/** The Store in IndexedDB, shared by this browser's tabs: `IdbStore.make({ name })`. */
export const IdbStore = { make: idb };
