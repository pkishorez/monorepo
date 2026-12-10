import sqlite3InitModule from '@sqlite.org/sqlite-wasm';
import type { Connection, Engine } from './serve.js';
import { serve } from './serve.js';
import type { FromWorker, ToWorker } from './protocol.js';

/*
 * The pool's worker, started by the one page of an origin that holds the
 * pool's lock. It keeps the pool's SQLite files in OPFS through SQLite's
 * own "opfs-sahpool" file system, which needs a dedicated worker and no
 * cross-origin isolation, and which only one worker may hold at a time.
 *
 * A page that held the pool a moment ago may not have let its files go
 * yet, so opening the pool is tried again for a while before it gives up.
 * The pool grows before it fills: each file takes one slot, and its
 * journal another while a write runs. Asks are answered one at a time, in
 * the order they came, since growing the pool waits.
 */

const JOURNAL = /-(journal|wal)$/;

const SPARE = 4;

const GROW_BY = 8;

const TRIES = 40;

const WAIT_MS = 250;

const pathOf = (file: string) => `/${file}`;

const fileOf = (path: string) => path.replace(/^\//, '');

const send = (message: FromWorker) => postMessage(message);

const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));

const name = self.name === '' ? 'sqlite' : self.name;

const POOL = {
  name,
  directory: `.sqlite-${name}`,
  preserveOnInitFailure: true,
  forceReinitIfPreviouslyFailed: true,
};

const opened = async () => {
  const sqlite3 = await sqlite3InitModule();
  for (let tried = 1; ; tried++) {
    try {
      return await sqlite3.installOpfsSAHPoolVfs(POOL);
    } catch (cause) {
      if (tried >= TRIES) throw cause;
      await pause(WAIT_MS);
    }
  }
};

const engineOver = (pool: Awaited<ReturnType<typeof opened>>): Engine => {
  const names = () =>
    pool
      .getFileNames()
      .filter((path) => !JOURNAL.test(path))
      .map(fileOf);
  return {
    names,
    open: (file) =>
      new pool.OpfsSAHPoolDb(pathOf(file)) as unknown as Connection,
    remove: (file) => {
      pool.unlink(pathOf(file));
    },
  };
};

const start = async () => {
  const pool = await opened();
  const grow = async () => {
    const free = Number(pool.getCapacity()) - Number(pool.getFileCount());
    if (free < SPARE) await pool.addCapacity(GROW_BY);
  };
  await grow();
  const answer = serve(engineOver(pool));
  let last = Promise.resolve();
  onmessage = (event: MessageEvent<ToWorker>) => {
    const { n, op } = event.data;
    last = last.then(async () => {
      if (op._tag !== 'Files' && op._tag !== 'Remove') await grow();
      send({ _tag: 'Answer', n, reply: answer(op) });
    });
  };
  send({ _tag: 'Ready' });
};

start().catch((cause: unknown) =>
  send({
    _tag: 'Unavailable',
    failure: {
      name: cause instanceof Error ? cause.name : 'Error',
      message: cause instanceof Error ? cause.message : String(cause),
    },
  }),
);
