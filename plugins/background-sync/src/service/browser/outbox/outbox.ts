import type {
  EnqueueRequest,
  ErrorCode,
  Job,
  Method,
} from '../../../contract/index.ts';
import { IDEMPOTENCY_HEADER, WEB_NAME } from './names.ts';
import { settle, toJob, type Outcome, type Stored } from './policy.ts';
import { openStore } from './store.ts';

/**
 * The web outbox, shared by the page and the service worker: jobs live in
 * IndexedDB, one context at a time sends them (Web Lock `kestack-background-sync`),
 * and every change is announced on BroadcastChannel `kestack-background-sync`.
 */
export interface Outbox {
  /** Rejects with an `OutboxError`: `Exists` for a taken id, `Failed` for a bad request. */
  readonly enqueue: (request: EnqueueRequest) => Promise<Job>;
  readonly get: (id: string) => Promise<Job | null>;
  /** Every job, oldest first. */
  readonly list: () => Promise<ReadonlyArray<Job>>;
  readonly remove: (id: string) => Promise<void>;
  /** Sends the pending jobs that are due, or all of them with `all`, oldest first. */
  readonly drain: (options?: { readonly all?: boolean }) => Promise<Left>;
  /** Drains, waiting out backoffs that end within `budget` ms. */
  readonly drainUntilIdle: (budget: number) => Promise<Left>;
  /** Hears every change, from this context and from others. */
  readonly subscribe: (listener: (job: Job) => void) => () => void;
  readonly close: () => void;
}

/** The pending jobs a drain left behind, and when the first is due. */
export interface Left {
  readonly count: number;
  readonly nextAt: number | null;
}

/** The browser APIs the outbox runs on; the page and the worker pass their own, tests pass fakes. */
export interface Env {
  readonly indexedDB: IDBFactory;
  readonly fetch: typeof fetch;
  /** Web Locks; without them, sends are serialized within this context only. */
  readonly locks?: Locks | undefined;
  /** Opens a BroadcastChannel; without it, other contexts' changes go unheard. */
  readonly channel?: ((name: string) => Channel) | undefined;
  /** False while offline: drains then send nothing and spend no attempts. */
  readonly online?: (() => boolean) | undefined;
  readonly now?: (() => number) | undefined;
  readonly wait?: ((ms: number) => Promise<void>) | undefined;
  /** Gives up on one request after this many ms. Defaults to 60 seconds. */
  readonly timeout?: number | undefined;
}

export interface Locks {
  readonly request: (
    name: string,
    callback: (lock: unknown) => Promise<void>,
  ) => Promise<unknown>;
}

export interface Channel {
  postMessage(message: unknown): void;
  addEventListener(
    type: 'message',
    listener: (event: MessageEvent) => void,
  ): void;
  close(): void;
}

export class OutboxError extends Error {
  constructor(
    readonly code: ErrorCode,
    message: string,
  ) {
    super(message);
    this.name = 'OutboxError';
  }
}

const METHODS: ReadonlyArray<Method> = ['POST', 'PUT', 'PATCH', 'DELETE'];

export const openOutbox = (env: Env): Outbox => {
  const store = openStore(env.indexedDB);
  const now = env.now ?? Date.now;
  const online = env.online ?? (() => true);
  const wait =
    env.wait ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const locked = lock(env.locks);
  const listeners = new Set<(job: Job) => void>();
  const hear = (job: Job) => listeners.forEach((listener) => listener(job));
  const channel = env.channel?.(WEB_NAME);
  channel?.addEventListener('message', (event) => {
    const data = event.data as { type?: unknown; job?: Job } | null;
    if (data?.type === 'change' && data.job !== undefined) hear(data.job);
  });
  const announce = (stored: Stored | null) => {
    if (stored === null) return;
    const job = toJob(stored);
    hear(job);
    channel?.postMessage({ type: 'change', job });
  };
  let lastCreated = 0;

  const sendOne = async (id: string) => {
    const sending = await store.update(id, (job) =>
      job.state === 'pending' ? { ...job, state: 'sending' } : null,
    );
    if (sending === null) return;
    announce(sending);
    const outcome = await send(env, sending);
    announce(
      await store.update(id, (job) =>
        job.state === 'sending' ? settle(job, outcome, now()) : null,
      ),
    );
  };

  const left = async (): Promise<Left> => {
    const pending = (await store.all()).filter(
      (job) => job.state === 'pending',
    );
    return {
      count: pending.length,
      nextAt:
        pending.length === 0
          ? null
          : Math.min(...pending.map((job) => job.nextAt)),
    };
  };

  const drain = ({ all = false }: { readonly all?: boolean } = {}) =>
    locked(async () => {
      // Only the lock holder sends, so a job still `sending` here was cut off by a crash or reload.
      for (const job of await store.all()) {
        if (job.state !== 'sending') continue;
        announce(
          await store.update(job.id, (current) =>
            current.state === 'sending'
              ? { ...current, state: 'pending' }
              : null,
          ),
        );
      }
      const due = (await store.all()).filter(
        (job) => job.state === 'pending' && (all || job.nextAt <= now()),
      );
      for (const job of due) {
        if (!online()) break;
        try {
          await sendOne(job.id);
        } catch {
          // A storage hiccup on one job must not hold back the rest.
        }
      }
      return left();
    });

  return {
    enqueue: async (request) => {
      const method = request.method ?? 'POST';
      if (typeof request.id !== 'string' || request.id === '') {
        throw new OutboxError('Failed', 'A job needs a non-empty id');
      }
      if (!METHODS.includes(method)) {
        throw new OutboxError('Failed', `Unsupported method ${method}`);
      }
      if (!isAbsolute(request.url)) {
        throw new OutboxError('Failed', `Not an absolute URL: ${request.url}`);
      }
      // Monotonic within this context, so two jobs enqueued in one millisecond keep their order.
      const createdAt = Math.max(now(), lastCreated + 1);
      lastCreated = createdAt;
      const job: Stored = {
        id: request.id,
        url: request.url,
        method,
        headers: { ...request.headers },
        body: request.body ?? null,
        state: 'pending',
        attempts: 0,
        status: null,
        error: null,
        createdAt,
        sentAt: null,
        nextAt: 0,
      };
      if (!(await store.add(job))) {
        throw new OutboxError('Exists', `Job ${request.id} already exists`);
      }
      announce(job);
      return toJob(job);
    },
    get: async (id) => {
      const job = await store.get(id);
      return job === null ? null : toJob(job);
    },
    list: async () => (await store.all()).map(toJob),
    remove: (id) => store.remove(id),
    drain,
    drainUntilIdle: async (budget) => {
      const deadline = now() + budget;
      for (;;) {
        const rest = await drain();
        if (rest.count === 0 || rest.nextAt === null || !online()) return rest;
        if (rest.nextAt > deadline) return rest;
        await wait(Math.max(0, rest.nextAt - now()));
      }
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    close: () => {
      listeners.clear();
      channel?.close();
    },
  };
};

/** Runs `task` while holding the outbox lock, across contexts when Web Locks exist. */
const lock = (locks: Locks | undefined) => {
  let tail: Promise<unknown> = Promise.resolve();
  return <A>(task: () => Promise<A>): Promise<A> => {
    const local = tail.then(() =>
      locks === undefined
        ? task()
        : new Promise<A>((resolve, reject) => {
            locks
              .request(WEB_NAME, () => task().then(resolve, reject))
              .catch(reject);
          }),
    );
    tail = local.catch(() => undefined);
    return local;
  };
};

const isAbsolute = (url: string) => {
  try {
    new URL(url);
    return true;
  } catch {
    return false;
  }
};

const send = async (env: Env, job: Stored): Promise<Outcome> => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), env.timeout ?? 60_000);
  try {
    const response = await env.fetch(job.url, {
      method: job.method,
      headers: { ...job.headers, [IDEMPOTENCY_HEADER]: job.id },
      ...(job.body === null ? {} : { body: job.body }),
      signal: controller.signal,
    });
    // Read the reply so the connection is released; its content is not kept.
    await response.arrayBuffer().catch(() => undefined);
    return { status: response.status };
  } catch (error) {
    return {
      status: null,
      error: error instanceof Error ? error.message : String(error),
    };
  } finally {
    clearTimeout(timer);
  }
};
