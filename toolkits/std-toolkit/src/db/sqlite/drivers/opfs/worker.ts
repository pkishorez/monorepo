import sqlite3InitModule from '@sqlite.org/sqlite-wasm';
import type { Connection, Engine } from './serve.js';
import { serve } from './serve.js';
import { filesIn, keptFor, pathOf } from './names.js';
import type { FromWorker, ToWorker } from './protocol.js';

const SPARE = 4;

const GROW_BY = 8;

const TRIES = 40;

const WAIT_MS = 250;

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
  return {
    names: () => filesIn(pool.getFileNames()),
    open: (file) =>
      new pool.OpfsSAHPoolDb(pathOf(file)) as unknown as Connection,
    remove: (file) => {
      for (const kept of keptFor(file, pool.getFileNames())) pool.unlink(kept);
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
