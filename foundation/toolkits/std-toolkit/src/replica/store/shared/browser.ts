import type { Entity } from '../../../core/index.js';
import {
  channelOver,
  type Adapter,
  type Channel,
  type Lock,
} from '../../shared/store/index.js';
import { webLocks, type BrowserLockManager } from './web-locks.js';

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
      const channel = new Channel(topic);
      channel.postMessage(database);
      channel.close();
    },
    listen: (heard) => {
      if (Channel === undefined) return;
      const channel = new Channel(topic);
      channel.onmessage = (event) => heard(String(event.data));
      (channel as { unref?: () => void }).unref?.();
    },
  };
};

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
