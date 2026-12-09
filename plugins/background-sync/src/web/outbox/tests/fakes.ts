import { IDBFactory } from 'fake-indexeddb';
import type { Channel, Env, Locks } from '../outbox.ts';

/** A scripted server: each call takes the next reply for its URL; the last one repeats. */
export const fakeFetch = (
  replies: Record<string, ReadonlyArray<number | 'network'>>,
) => {
  const calls: Array<{
    url: string;
    method: string;
    headers: Record<string, string>;
    body: string | null;
  }> = [];
  const seen = new Map<string, number>();
  let gate: Promise<void> | undefined;
  const fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    calls.push({
      url,
      method: init?.method ?? 'GET',
      headers: { ...(init?.headers as Record<string, string>) },
      body: (init?.body as string | undefined) ?? null,
    });
    if (gate !== undefined) await gate;
    const script = replies[url] ?? [200];
    const index = seen.get(url) ?? 0;
    seen.set(url, index + 1);
    const reply = script[Math.min(index, script.length - 1)] ?? 200;
    if (reply === 'network') throw new TypeError('Failed to fetch');
    return new Response(reply === 204 ? null : 'ok', { status: reply });
  }) as typeof globalThis.fetch;
  return {
    fetch,
    calls,
    /** Holds every reply until the returned function is called. */
    hold: () => {
      let release!: () => void;
      gate = new Promise((resolve) => (release = resolve));
      return () => {
        gate = undefined;
        release();
      };
    },
  };
};

/** Web Locks shared by every outbox given it, counting how many hold the lock at once. */
export const fakeLocks = () => {
  let tail: Promise<unknown> = Promise.resolve();
  let holders = 0;
  const state = { most: 0 };
  const locks: Locks = {
    request: (_name, callback) => {
      const run = tail.then(async () => {
        holders += 1;
        state.most = Math.max(state.most, holders);
        try {
          await callback({});
        } finally {
          holders -= 1;
        }
      });
      tail = run.catch(() => undefined);
      return run;
    },
  };
  return { locks, state };
};

/** BroadcastChannels that deliver to every other channel of the same name. */
export const fakeChannels = () => {
  const open = new Set<{
    name: string;
    listeners: Array<(event: MessageEvent) => void>;
  }>();
  return (name: string): Channel => {
    const self = {
      name,
      listeners: [] as Array<(event: MessageEvent) => void>,
    };
    open.add(self);
    return {
      postMessage: (data) => {
        for (const other of open) {
          if (other === self || other.name !== name) continue;
          queueMicrotask(() =>
            other.listeners.forEach((listener) =>
              listener({ data } as MessageEvent),
            ),
          );
        }
      },
      addEventListener: (_type, listener) => self.listeners.push(listener),
      close: () => open.delete(self),
    };
  };
};

/** A clock that `wait` moves forward at once. */
export const fakeClock = (start = 1_700_000_000_000) => {
  const clock = { time: start };
  return {
    clock,
    now: () => clock.time,
    wait: async (ms: number) => {
      clock.time += ms;
    },
  };
};

/** An outbox environment over fresh fakes; override any part. */
export const fakeEnv = (overrides: Partial<Env> = {}) => {
  const server = fakeFetch({});
  const { now, wait, clock } = fakeClock();
  const env: Env = {
    indexedDB: new IDBFactory(),
    fetch: server.fetch,
    now,
    wait,
    ...overrides,
  };
  return { env, server, clock };
};
