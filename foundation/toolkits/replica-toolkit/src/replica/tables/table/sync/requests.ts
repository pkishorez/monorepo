import { Deferred, Effect, Queue } from 'effect';

export type Request = 'refresh' | 'older';

export type Message =
  | { readonly _tag: 'Ask'; readonly request: Request; readonly id: string }
  | { readonly _tag: 'Done'; readonly id: string }
  | { readonly _tag: 'Joined' };

interface Ticket {
  readonly id: string;
  readonly done: Deferred.Deferred<void>;
  readonly remote: boolean;
}

export interface Requests {
  readonly refresh: (
    id: string,
    remote: boolean,
  ) => Effect.Effect<Effect.Effect<void>>;
  readonly older: Effect.Effect<void>;
  readonly nextRefresh: Effect.Effect<void>;
  readonly nextOlder: Effect.Effect<void>;
  readonly waiting: () => boolean;
  readonly adopt: Effect.Effect<void>;
  readonly settle: Effect.Effect<void>;
  readonly settleAll: Effect.Effect<void>;
  readonly answered: (id: string) => void;
}

export const requestId = (): string => globalThis.crypto.randomUUID();

export const isMessage = (value: unknown): value is Message =>
  typeof value === 'object' &&
  value !== null &&
  ['Ask', 'Done', 'Joined'].includes((value as Message)._tag);

export const makeRequests = (
  reply: (id: string) => Effect.Effect<void>,
): Effect.Effect<Requests> =>
  Effect.gen(function* () {
    const wake = yield* Queue.sliding<void>(1);
    const olders = yield* Queue.sliding<void>(1);
    let pending: Array<Ticket> = [];
    let inFlight: Array<Ticket> = [];

    const finish = (tickets: ReadonlyArray<Ticket>) =>
      Effect.forEach(
        tickets,
        (ticket) => {
          Deferred.doneUnsafe(ticket.done, Effect.void);
          return ticket.remote ? reply(ticket.id) : Effect.void;
        },
        { discard: true },
      );

    const refresh = (id: string, remote: boolean) =>
      Effect.gen(function* () {
        const ticket: Ticket = { id, done: Deferred.makeUnsafe(), remote };
        pending.push(ticket);
        yield* Queue.offer(wake, undefined);
        return Deferred.await(ticket.done);
      });

    return {
      refresh,
      older: Effect.asVoid(Queue.offer(olders, undefined)),
      nextRefresh: Queue.take(wake),
      nextOlder: Queue.take(olders),
      waiting: () => pending.length > 0,
      adopt: Effect.suspend(() => {
        inFlight = [...inFlight, ...pending];
        pending = [];
        return Effect.asVoid(Queue.clear(wake));
      }),
      settle: Effect.suspend(() => {
        const done = inFlight;
        inFlight = [];
        return finish(done);
      }),
      settleAll: Effect.suspend(() => {
        const done = [...inFlight, ...pending];
        inFlight = [];
        pending = [];
        return finish(done);
      }),
      answered: (id) => {
        const done = pending.filter((ticket) => ticket.id === id);
        pending = pending.filter((ticket) => ticket.id !== id);
        for (const ticket of done)
          Deferred.doneUnsafe(ticket.done, Effect.void);
      },
    };
  });
