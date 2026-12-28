import { DatabaseSync } from 'node:sqlite';
import * as Cloudflare from '@alchemy.run/cloudflare';
import type { DurableObjectSQLiteStorage } from '@kestack/std-toolkit/db/sqlite/durable-object';

/** The server's end of one WebSocket, and what was sent over it. */
export interface FakeSocket {
  /** The socket as Alchemy hands it to the Durable Object's callbacks. */
  readonly socket: Cloudflare.WebSocket;
  readonly sent: ReadonlyArray<string>;
  readonly closed: ReadonlyArray<{
    readonly code: number;
    readonly reason: string;
  }>;
  /** Called with each message sent, once set. */
  onSent: ((data: string) => void) | undefined;
}

/** A Durable Object with no code in it: its state, its SQLite and its sockets. */
export interface FakeDurableObject {
  readonly state: Cloudflare.DurableObjectState['Service'];
  /** Every socket it accepted and still holds, oldest first. */
  readonly sockets: ReadonlyArray<FakeSocket>;
  readonly rows: (table: string) => number;
  /**
   * The object after a sleep, with the same SQLite and the same sockets.
   *
   * Sockets in `lost` closed while it slept, and it was never told.
   */
  readonly sleep: (lost?: ReadonlyArray<FakeSocket>) => FakeDurableObject;
}

interface NativeSocket {
  readonly fake: FakeSocket;
  readonly send: (data: string) => void;
  readonly close: (code: number, reason: string) => void;
  readonly serializeAttachment: (value: unknown) => void;
  readonly deserializeAttachment: () => unknown;
}

const nativeSocket = (attached: unknown = null): NativeSocket => {
  let attachment = structuredClone(attached);
  const sent: string[] = [];
  const closed: Array<{ code: number; reason: string }> = [];
  const native: NativeSocket = {
    send: (data) => {
      sent.push(data);
      fake.onSent?.(data);
    },
    close: (code, reason) => void closed.push({ code, reason }),
    serializeAttachment: (value) => {
      attachment = structuredClone(value);
    },
    deserializeAttachment: () => attachment,
    get fake() {
      return fake;
    },
  };
  const fake: FakeSocket = {
    socket: Cloudflare.fromWebSocket(
      native as unknown as Cloudflare.RawWebSocket,
    ),
    sent,
    closed,
    onSent: undefined,
  };
  return native;
};

const storageOf = (database: DatabaseSync): DurableObjectSQLiteStorage => ({
  sql: {
    exec: (sql, ...parameters) => {
      const statement = database.prepare(sql);
      const rows =
        statement.columns().length > 0
          ? statement.all(...parameters)
          : (statement.run(...parameters), []);
      return { toArray: () => rows as never, rowsWritten: 0 };
    },
  },
  transactionSync: (callback) => {
    database.exec('BEGIN');
    try {
      const result = callback();
      database.exec('COMMIT');
      return result;
    } catch (cause) {
      database.exec('ROLLBACK');
      throw cause;
    }
  },
});

const objectOn = (
  database: DatabaseSync,
  natives: NativeSocket[],
): FakeDurableObject => ({
  state: Cloudflare.fromDurableObjectState({
    storage: storageOf(database),
    acceptWebSocket: (native: NativeSocket) => void natives.push(native),
    getWebSockets: () => natives,
    setWebSocketAutoResponse: () => {},
  } as never),
  get sockets() {
    return natives.map(({ fake }) => fake);
  },
  rows: (table) =>
    Number(
      database
        .prepare(
          `SELECT count(*) AS n FROM ${table} WHERE _e NOT LIKE '\\_\\_%' ESCAPE '\\'`,
        )
        .get()?.['n'],
    ),
  sleep: (lost = []) =>
    objectOn(
      database,
      natives
        .filter(({ fake }) => !lost.includes(fake))
        .map((native) => nativeSocket(native.deserializeAttachment())),
    ),
});

/** A Durable Object for a test, to run `server` in. */
export const fakeDurableObject = (): FakeDurableObject =>
  objectOn(new DatabaseSync(':memory:'), []);

/** The globals a Durable Object has and Node does not, for a test to stub. */
export const workerdGlobals = {
  WebSocketRequestResponsePair: class {},
  WebSocketPair: class {
    constructor() {
      return [nativeSocket(), nativeSocket()];
    }
  },
  Response: class extends Response {
    constructor(body?: BodyInit | null, init?: ResponseInit) {
      super(body, init?.status === 101 ? {} : init);
    }
  },
};
