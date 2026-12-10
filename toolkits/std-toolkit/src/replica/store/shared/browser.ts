import type { Entity } from '../../../core/index.js';
import {
  channelOver,
  type Adapter,
  type Channel,
  type Lock,
} from '../../shared/store/index.js';
import { webLocks, type BrowserLockManager } from './web-locks.js';

/*
 * How a browser's tabs share a Store, wherever it keeps its databases:
 * every write heard in every tab through a BroadcastChannel named as the
 * StdTable's own Broadcaster names it, a Web Lock per scope a Strategy
 * fetches, and removals told on one channel per Store. A browser without
 * one of them goes without: every tab fetches, or no tab hears the others.
 */

type BroadcastChannelLike = {
  postMessage(message: unknown): void;
  onmessage: ((event: { data: unknown }) => void) | null;
  close(): void;
};

type Globals = {
  readonly navigator?: { readonly locks?: BrowserLockManager };
  readonly BroadcastChannel?: new (name: string) => BroadcastChannelLike;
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

const removals = (name: string): Adapter['removals'] => {
  const Channel = (globalThis as Globals).BroadcastChannel;
  const topic = `std-toolkit/replica/${name}#removed`;
  return {
    tell: (database) => {
      if (Channel === undefined) return;
      // Closed straight away: a posted message is still delivered, and an
      // open channel keeps a Node process alive.
      const channel = new Channel(topic);
      channel.postMessage(database);
      channel.close();
    },
    listen: (heard) => {
      if (Channel === undefined) return;
      const channel = new Channel(topic);
      channel.onmessage = (event) => heard(String(event.data));
      // Node keeps a process alive while a channel is open; a browser does not care.
      (channel as { unref?: () => void }).unref?.();
    },
  };
};

/** How this browser's tabs share the Store named `name`. */
export const sharedByTabs = (
  name: string,
): Pick<Adapter, 'channel' | 'lock' | 'removals'> => {
  const locks = (globalThis as Globals).navigator?.locks;
  return {
    channel: broadcastChannel,
    lock: locks ? webLocks(locks) : everyoneFetches,
    removals: removals(name),
  };
};
