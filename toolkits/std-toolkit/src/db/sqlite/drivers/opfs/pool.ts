import { Effect } from 'effect';
import {
  SQLiteChangesMismatch,
  type SQLiteDriver,
  type SQLiteRow,
} from '../../shared/database/index.js';
import type {
  Failure,
  FromWorker,
  Op,
  Reply,
  ToWorker,
  Value,
  Wire,
} from './protocol.js';

/*
 * A pool of SQLite files in OPFS, shared by every page of one origin: a
 * tab, an app's frame, a hidden page. SQLite's OPFS file system lets only
 * one worker hold the files, so one page leads.
 *
 * 1. Wait    Every page on screen that uses the pool asks for its Web
 *            Lock, so they queue for it.
 * 2. Lead    The page holding the lock starts the worker, answers every
 *            other page's asks through it, and says it leads.
 * 3. Ask     Any other page sends each ask over the pool's
 *            BroadcastChannel and waits for the answer named for it. When
 *            a page starts leading, every page sends again what is still
 *            unanswered.
 *
 * A page that goes lets the lock go with it, and the next page waiting
 * leads. So does a page that leaves the screen: it finishes what it was
 * asked, stops its worker and lets the lock go, since a browser may freeze
 * a hidden page, which would then hold the lock and answer no one. It
 * queues again when it is back on screen. Every ask is whole (a write is one transaction), so it never
 * spans two leaders. One answered by a leader that went before its answer
 * arrived is asked again of the next: a write's `expectedChanges` then
 * fails it rather than writing twice.
 */

/** The pool's files, by name: a driver for one, every name, a file's size, and deleting one. */
export interface SQLitePool {
  readonly driver: (file: string) => SQLiteDriver;
  readonly files: Effect.Effect<ReadonlyArray<string>, unknown>;
  readonly bytes: (file: string) => Effect.Effect<number, unknown>;
  readonly remove: (file: string) => Effect.Effect<void, unknown>;
}

type LockManager = {
  request: (name: string, callback: () => Promise<void>) => Promise<unknown>;
};

type Channel = {
  postMessage(message: Wire): void;
  onmessage: ((event: { readonly data: Wire }) => void) | null;
};

type Worker = {
  postMessage(message: ToWorker): void;
  addEventListener(
    type: 'message',
    listener: (event: { readonly data: FromWorker }) => void,
  ): void;
  addEventListener(type: 'error', listener: () => void): void;
  terminate(): void;
};

/** Whether the page is on screen, and word when that changes. */
export interface PageShown {
  readonly now: () => boolean;
  readonly onChange: (listener: () => void) => void;
}

/** What a pool needs of the page: tests give their own. */
export interface PoolGlobals {
  readonly locks: LockManager;
  readonly channel: (name: string) => Channel;
  readonly page: () => string;
  readonly shown: PageShown;
}

export interface OpfsPoolOptions {
  /** The pool's name: its files live in OPFS under `.sqlite-<name>`, and its lock and channel are named for it. */
  readonly name: string;
  /**
   * Starts the pool's worker, the `/worker` door of this package, with the
   * options given: `(options) => new SQLiteWorker(options)` for a bundler's
   * worker import.
   */
  readonly worker: (options: {
    readonly name: string;
    readonly type: 'module';
  }) => Worker;
  readonly globals?: PoolGlobals;
}

const browser = (): PoolGlobals => {
  const found = globalThis as {
    readonly navigator?: { readonly locks?: LockManager };
    readonly BroadcastChannel?: new (name: string) => Channel;
    readonly crypto?: { randomUUID(): string };
    readonly document?: {
      readonly visibilityState: string;
      addEventListener(type: 'visibilitychange', listener: () => void): void;
    };
  };
  const { document } = found;
  const locks = found.navigator?.locks;
  const Broadcast = found.BroadcastChannel;
  if (locks === undefined || Broadcast === undefined)
    throw new Error(
      '[@kestack/std-toolkit/db/sqlite/opfs] this browser has no Web Locks or BroadcastChannel',
    );
  return {
    locks,
    channel: (name) => new Broadcast(name),
    page: () => found.crypto?.randomUUID() ?? `${Date.now()}-${Math.random()}`,
    shown: {
      now: () =>
        document === undefined || document.visibilityState !== 'hidden',
      onChange: (listener) =>
        document?.addEventListener('visibilitychange', listener),
    },
  };
};

class PoolFailure extends Error {
  constructor(failure: Failure) {
    super(failure.message);
    this.name = failure.name;
  }
}

const valueOf = (reply: Reply): Value => {
  if (reply._tag === 'Done') return reply.value;
  const { failure } = reply;
  throw failure.name === 'SQLiteChangesMismatch' && failure.index !== undefined
    ? new SQLiteChangesMismatch(failure.index)
    : new PoolFailure(failure);
};

const SETTLE_MS = 2_000;

const leaderOf = (worker: Worker) => {
  let n = 0;
  const waiting = new Map<number, (reply: Reply) => void>();
  let unavailable: Failure | null = null;
  const ready = new Promise<void>((started) => {
    const fail = (failure: Failure) => {
      unavailable = failure;
      for (const answer of waiting.values())
        answer({ _tag: 'Failed', failure });
      waiting.clear();
      started();
    };
    worker.addEventListener('error', () =>
      fail({ name: 'Error', message: 'The SQLite worker did not start.' }),
    );
    worker.addEventListener('message', ({ data }) => {
      if (data._tag === 'Ready') started();
      else if (data._tag === 'Unavailable') fail(data.failure);
      else {
        waiting.get(data.n)?.(data.reply);
        waiting.delete(data.n);
      }
    });
  });
  const ask = (op: Op) =>
    ready.then(
      () =>
        new Promise<Reply>((answer) => {
          if (unavailable !== null)
            return answer({ _tag: 'Failed', failure: unavailable });
          const asked = ++n;
          waiting.set(asked, answer);
          worker.postMessage({ n: asked, op });
        }),
    );
  const stop = async () => {
    const until = Date.now() + SETTLE_MS;
    while (waiting.size > 0 && Date.now() < until)
      await new Promise((later) => setTimeout(later, 10));
    worker.terminate();
  };
  return { ready, ask, stop };
};

const FORGET_MS = 60_000;

const later = (run: () => void) => void setTimeout(run, 0);

/** A pool of SQLite files in OPFS, shared by every page of this origin. */
export const opfsPool = (options: OpfsPoolOptions): SQLitePool => {
  const topic = `std-toolkit/sqlite/${options.name}`;
  let globals: PoolGlobals | undefined;
  let channel: Channel | undefined;
  let me = '';
  let n = 0;
  const unanswered = new Map<
    number,
    { readonly op: Op; readonly answer: (reply: Reply) => void }
  >();
  let leading: ((op: Op) => Promise<Reply>) | null = null;
  let answered = new Map<string, Promise<Reply>>();
  let queued = false;
  let stepDown: (() => void) | null = null;

  const askLeader = (asked: number, op: Op) =>
    channel?.postMessage({ _tag: 'Ask', page: me, n: asked, op });

  const answerOther = (page: string, asked: number, op: Op) => {
    if (leading === null) return;
    const key = `${page}#${asked}`;
    let reply = answered.get(key);
    if (reply === undefined) {
      reply = leading(op);
      answered.set(key, reply);
      void reply.then(() => setTimeout(() => answered.delete(key), FORGET_MS));
    }
    void reply.then((value) =>
      channel?.postMessage({ _tag: 'Answer', page, n: asked, reply: value }),
    );
  };

  const lead = async () => {
    if (globals?.shown.now() === false) return void (queued = false);
    const leader = leaderOf(
      options.worker({ name: options.name, type: 'module' }),
    );
    const hidden = new Promise<void>((done) => (stepDown = done));
    await leader.ready;
    answered = new Map();
    leading = leader.ask;
    channel?.postMessage({ _tag: 'Leading', page: me });
    for (const [asked, { op, answer }] of unanswered) {
      unanswered.delete(asked);
      void leader.ask(op).then(answer);
    }
    await hidden;
    leading = null;
    stepDown = null;
    await leader.stop();
    queued = false;
    later(queue);
  };

  const queue = () => {
    if (queued || globals === undefined || !globals.shown.now()) return;
    queued = true;
    void globals.locks.request(topic, lead);
  };

  const shownChanged = () => {
    if (globals?.shown.now() === false) stepDown?.();
    else queue();
  };

  const start = () => {
    if (globals !== undefined) return;
    globals = options.globals ?? browser();
    me = globals.page();
    channel = globals.channel(topic);
    channel.onmessage = ({ data }) => {
      if (data._tag === 'Leading') {
        if (data.page !== me)
          for (const [asked, { op }] of unanswered) askLeader(asked, op);
      } else if (data._tag === 'Ask') answerOther(data.page, data.n, data.op);
      else if (data.page === me) {
        unanswered.get(data.n)?.answer(data.reply);
        unanswered.delete(data.n);
      }
    };
    globals.shown.onChange(shownChanged);
    queue();
  };

  const ask = (op: Op): Effect.Effect<Value, unknown> =>
    Effect.tryPromise({
      try: async () => {
        start();
        const reply =
          leading !== null
            ? await leading(op)
            : await new Promise<Reply>((answer) => {
                const asked = ++n;
                unanswered.set(asked, { op, answer });
                askLeader(asked, op);
              });
        return valueOf(reply);
      },
      catch: (cause) => cause,
    });

  return {
    driver: (file) => ({
      run: (sql, parameters = []) =>
        ask({ _tag: 'Run', file, sql, parameters }) as Effect.Effect<
          { readonly changes: number },
          unknown
        >,
      all: (sql, parameters = []) =>
        ask({ _tag: 'All', file, sql, parameters }) as Effect.Effect<
          readonly SQLiteRow[],
          unknown
        >,
      transaction: (statements) =>
        Effect.asVoid(ask({ _tag: 'Transaction', file, statements })),
    }),
    files: ask({ _tag: 'Files' }) as Effect.Effect<
      ReadonlyArray<string>,
      unknown
    >,
    bytes: (file) =>
      ask({ _tag: 'Bytes', file }) as Effect.Effect<number, unknown>,
    remove: (file) => Effect.asVoid(ask({ _tag: 'Remove', file })),
  };
};
