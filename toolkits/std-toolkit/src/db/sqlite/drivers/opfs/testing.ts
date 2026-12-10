import sqlite3InitModule from '@sqlite.org/sqlite-wasm';
import { opfsPool, type PoolGlobals } from './pool.js';
import { filesIn, keptFor, pathOf } from './names.js';
import { serve, type Connection, type Engine } from './serve.js';
import type { FromWorker, ToWorker, Wire } from './protocol.js';

/*
 * Pages of one origin sharing an OPFS pool, for tests in Node: SQLite's
 * own wasm build on in-memory files that outlive any one worker, as OPFS
 * files outlive the page that wrote them, kept under a URI path as SQLite's
 * OPFS pool keeps them; Web Locks and a BroadcastChannel
 * that deliver as a browser's do; and a way to close a page.
 */

const sqlite3 = await sqlite3InitModule();

const engineOf = (): Engine => {
  const files = new Map<string, Connection>();
  return {
    open: (file) => {
      const kept = encodeURI(pathOf(file));
      let connection = files.get(kept);
      if (connection === undefined) {
        connection = new sqlite3.oo1.DB(':memory:') as unknown as Connection;
        files.set(kept, connection);
      }
      return { ...bound(connection), close: () => {} };
    },
    names: () => filesIn([...files.keys()]),
    remove: (file) => {
      for (const kept of keptFor(file, [...files.keys()])) {
        files.get(kept)?.close();
        files.delete(kept);
      }
    },
  };
};

const bound = (connection: Connection): Connection => ({
  exec: (options) => connection.exec(options),
  changes: () => connection.changes(),
  selectValue: (sql) => connection.selectValue(sql),
  close: () => connection.close(),
});

interface Page {
  readonly id: string;
  closed: boolean;
  shown: boolean;
  readonly shownListeners: Array<() => void>;
}

const later = (run: () => void) => setTimeout(run, 0);

/** One origin's pages: `testOrigin().open()` is a page with its pool; `close` closes it, `hide` and `show` take it off and back on screen. */
export const testOrigin = () => {
  const engine = engineOf();
  const listeners = new Map<
    string,
    Set<{ page: Page; heard: (wire: Wire) => void }>
  >();
  const queue: Array<{ page: Page; start: () => void }> = [];
  let holder: Page | null = null;
  let pages = 0;

  const next = () => {
    while (holder === null && queue.length > 0) {
      const waiting = queue.shift()!;
      if (waiting.page.closed) continue;
      holder = waiting.page;
      waiting.start();
    }
  };

  const globalsOf = (page: Page): PoolGlobals => ({
    page: () => page.id,
    locks: {
      request: (_name, callback) => {
        queue.push({
          page,
          start: () =>
            void callback().then(() => {
              if (holder !== page) return;
              holder = null;
              later(next);
            }),
        });
        later(next);
        return new Promise(() => {});
      },
    },
    shown: {
      now: () => page.shown,
      onChange: (listener) => page.shownListeners.push(listener),
    },
    channel: (name) => {
      const channel: {
        postMessage(message: Wire): void;
        onmessage: ((event: { readonly data: Wire }) => void) | null;
      } = {
        onmessage: null,
        postMessage: (message) => {
          if (page.closed) return;
          for (const other of listeners.get(name) ?? [])
            if (other.page !== page && !other.page.closed)
              later(() => other.heard(message));
        },
      };
      const all = listeners.get(name) ?? new Set();
      all.add({ page, heard: (wire) => channel.onmessage?.({ data: wire }) });
      listeners.set(name, all);
      return channel;
    },
  });

  const workerOf = (page: Page) => {
    const answer = serve(engine);
    let heard: (event: { readonly data: FromWorker }) => void = () => {};
    const worker = {
      addEventListener: (
        type: 'message' | 'error',
        listener: (event: { readonly data: FromWorker }) => void,
      ) => {
        if (type === 'message') heard = listener;
      },
      terminate: () => {
        heard = () => {};
      },
      postMessage: ({ n, op }: ToWorker) =>
        later(() => {
          if (page.closed) return;
          const reply = answer(op);
          later(() => {
            if (!page.closed) heard({ data: { _tag: 'Answer', n, reply } });
          });
        }),
    };
    later(() => heard({ data: { _tag: 'Ready' } }));
    return worker;
  };

  /** A page that opens the pool. */
  const open = (name = 'test') => {
    const page: Page = {
      id: `page-${++pages}`,
      closed: false,
      shown: true,
      shownListeners: [],
    };
    const show = (shown: boolean) => {
      page.shown = shown;
      for (const listener of page.shownListeners) listener();
    };
    const pool = opfsPool({
      name,
      worker: () => workerOf(page),
      globals: globalsOf(page),
    });
    return {
      pool,
      close: () => {
        page.closed = true;
        if (holder === page) {
          holder = null;
          later(next);
        }
      },
      leads: () => holder === page,
      hide: () => show(false),
      show: () => show(true),
    };
  };

  return { open };
};
