import * as Cloudflare from '@alchemy.run/cloudflare';
import { Context, Effect, Layer, Option, Schema, Stream } from 'effect';
import { Rpc as EffectRpc, RpcGroup } from 'effect/rpc';
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  expectTypeOf,
  it,
  vi,
} from 'vitest';
import { middleware } from '../rpc/index.ts';
import {
  fakeDurableObject,
  workerdGlobals,
  type FakeDurableObject,
} from '../rpc/transport/websocket/server/durable-object/fake/index.ts';
import {
  RESUME_LOST,
  server as durableServer,
  type StoredConnectionSlot,
} from '../rpc/transport/websocket/server/durable-object/index.ts';
import {
  checkpoint as websocketCheckpoint,
  InvocationKind,
} from '../rpc/transport/websocket/index.ts';
import { inside, open, send, watch } from './harness.ts';

class Forbidden extends Schema.Error<Forbidden>('replay/Forbidden')({
  _tag: Schema.tag('Forbidden'),
}) {}
const Access = middleware<boolean>()('replay/Access', {
  error: Forbidden,
});
const Group = Access.with(true)(
  RpcGroup.make(
    EffectRpc.make('watch', { success: Schema.Number, stream: true }),
  ),
);
const Plain = RpcGroup.make(
  EffectRpc.make('watch', { success: Schema.Number, stream: true }),
);
const Identity = Context.Reference<string>('replay/Identity', {
  defaultValue: () => 'anonymous',
});

beforeEach(() => {
  for (const [name, value] of Object.entries(workerdGlobals))
    vi.stubGlobal(name, value);
});
afterEach(() => vi.unstubAllGlobals());

const rows = (object: FakeDurableObject) => object.rows('rpc_stream_store');

const booter =
  <L extends Layer.Layer<any, any, never>>(
    group: typeof Plain | typeof Group,
    handlers: L,
    connection?: StoredConnectionSlot<string>,
  ) =>
  (object: FakeDurableObject) =>
    inside(
      object,
      durableServer(group as typeof Plain, handlers as never, { connection }),
    );

describe('a Durable Object that sleeps', () => {
  it('replays every in-flight stream without requiring a checkpoint', async () => {
    let starts = 0;
    const boot = booter(
      Plain,
      Plain.toLayer({
        watch: () =>
          Stream.unwrap(
            Effect.sync(() => {
              starts++;
              return Stream.never;
            }),
          ),
      }),
    );

    const object = fakeDurableObject();
    const firstServer = await boot(object);
    const first = await open(object, firstServer);
    await send(firstServer, first, watch('0'));
    await vi.waitFor(() => expect(starts).toBe(1));

    const woken = object.sleep();
    const resumed = woken.sockets[0]!;
    await boot(woken);
    await vi.waitFor(() => expect(starts).toBe(2));
    expect(resumed.closed).toEqual([]);
  });

  it('serves a socket handed back in a fresh wrapper, as each workerd callback does', async () => {
    let starts = 0;
    const boot = booter(
      Plain,
      Plain.toLayer({
        watch: () =>
          Stream.unwrap(
            Effect.sync(() => {
              starts++;
              return Stream.never;
            }),
          ),
      }),
    );
    const object = fakeDurableObject();
    const server = await boot(object);
    const first = await open(object, server);
    const again = { ...first, socket: { ...first.socket } };
    await send(server, again, watch('0'));
    await vi.waitFor(() => expect(starts).toBe(1));
    expect(first.closed).toEqual([]);
  });

  it('restores a stream before processing the close event that woke the object', async () => {
    const events: string[] = [];
    const boot = booter(
      Plain,
      Plain.toLayer({
        watch: () =>
          Stream.unwrap(
            Effect.sync(() => {
              events.push('start');
              return Stream.never.pipe(
                Stream.ensuring(Effect.sync(() => events.push('stop'))),
              );
            }),
          ),
      }),
    );
    const object = fakeDurableObject();
    const firstServer = await boot(object);
    const first = await open(object, firstServer);
    await send(firstServer, first, watch('close-race'));
    await vi.waitFor(() => expect(events).toEqual(['start']));

    const woken = object.sleep();
    const resumed = woken.sockets[0]!;
    const server = await boot(woken);
    await Effect.runPromise(
      server.webSocketClose(resumed.socket, 1000, 'closed'),
    );
    await vi.waitFor(() => expect(events).toEqual(['start', 'start', 'stop']));
  });

  it('rechecks authorization on replay, resumes from the checkpoint, and never trusts a client replay header', async () => {
    let allowed = true;
    let admissions = 0;
    const calls: Array<{
      kind: string;
      identity: string;
      token: string | undefined;
    }> = [];
    const cursors: number[] = [];
    const middleware = Access.layer(({ headers }) =>
      Effect.gen(function* () {
        const kind = yield* InvocationKind;
        calls.push({
          kind,
          identity: yield* Identity,
          token: headers.authorization,
        });
        if (!allowed) return yield* new Forbidden();
        if (kind === 'fresh') admissions++;
      }),
    );
    const handlers = Group.toLayer({
      watch: () =>
        Stream.unwrap(
          Effect.gen(function* () {
            const checkpoint = yield* websocketCheckpoint(
              Schema.NumberFromString,
            );
            expectTypeOf(checkpoint.put).parameter(0).toEqualTypeOf<number>();
            const cursor = Option.getOrElse(
              yield* checkpoint.get().pipe(Effect.orDie),
              () => 0,
            );
            cursors.push(cursor);
            yield* checkpoint.put(cursor + 1).pipe(Effect.orDie);
            return Stream.make(cursor + 1).pipe(Stream.concat(Stream.never));
          }),
        ),
    });
    const boot = booter(Group, Layer.merge(handlers, middleware), {
      tag: Identity,
      initial: () => Effect.succeed('user-1'),
    });
    const object = fakeDurableObject();
    const firstServer = await boot(object);
    const first = await open(object, firstServer);
    await send(
      firstServer,
      first,
      watch('1', [
        ['authorization', 'original-token'],
        ['invocation-kind', 'replay'],
      ]),
    );
    await vi.waitFor(() => expect(cursors).toEqual([0]));

    const woken = object.sleep();
    await boot(woken);
    await vi.waitFor(() => expect(cursors).toEqual([0, 1]));
    expect(admissions).toBe(1);
    expect(calls).toEqual([
      { kind: 'fresh', identity: 'user-1', token: 'original-token' },
      { kind: 'replay', identity: 'user-1', token: 'original-token' },
    ]);

    allowed = false;
    const again = woken.sleep();
    const denied = again.sockets[0]!;
    await boot(again);
    await vi.waitFor(() => expect(denied.sent.join('')).toContain('Forbidden'));
    expect(cursors).toEqual([0, 1]);
    expect(rows(again)).toBe(1);
    expect(admissions).toBe(1);
  });

  it('removes a cancelled request so another activation cannot replay it', async () => {
    let starts = 0;
    const boot = booter(
      Plain,
      Plain.toLayer({
        watch: () =>
          Stream.unwrap(
            Effect.gen(function* () {
              starts++;
              yield* (yield* websocketCheckpoint(Schema.Number))
                .put(starts)
                .pipe(Effect.orDie);
              return Stream.never;
            }),
          ),
      }),
    );
    const object = fakeDurableObject();
    const server = await boot(object);
    const s = await open(object, server);
    await send(server, s, watch('2'));
    await vi.waitFor(() => expect(starts).toBe(1));
    await send(
      server,
      s,
      JSON.stringify({ _tag: 'Interrupt', requestId: '2' }),
    );

    const woken = object.sleep();
    const next = woken.sockets[0]!;
    const nextServer = await boot(woken);
    await send(nextServer, next, JSON.stringify({ _tag: 'Ping' }));
    expect(starts).toBe(1);
  });

  it('closes a live socket whose record is missing, without replaying anything', async () => {
    let starts = 0;
    const boot = booter(
      Plain,
      Plain.toLayer({
        watch: () => Stream.unwrap(Effect.sync(() => (starts++, Stream.never))),
      }),
    );
    const object = fakeDurableObject();
    const server = await boot(object);
    const kept = await open(object, server);
    await send(server, kept, watch('1'));
    await vi.waitFor(() => expect(starts).toBe(1));

    const woken = object.sleep();
    const resumed = woken.sockets[0]!;
    await inside(woken, Cloudflare.upgrade());
    const lost = woken.sockets[1]!;
    const wokenServer = await boot(woken);
    await vi.waitFor(() => expect(starts).toBe(2));
    expect(lost.closed).toEqual([{ code: RESUME_LOST, reason: 'resume lost' }]);
    expect(resumed.closed).toEqual([]);

    await inside(woken, Cloudflare.upgrade());
    const stranger = woken.sockets[2]!;
    await send(wokenServer, stranger, watch('9'));
    expect(stranger.closed).toEqual([{ code: 4000, reason: 'resume lost' }]);
    expect(starts).toBe(2);
  });

  it('ends a connection its value no longer holds for', async () => {
    const ended = new Set<string>();
    const boot = booter(Plain, Plain.toLayer({ watch: () => Stream.make(1) }), {
      tag: Identity,
      initial: () => Effect.succeed('ada'),
      keep: (who) =>
        Effect.sync(() =>
          ended.has(who) ? { code: 4001, reason: 'signed out' } : null,
        ),
    });
    const object = fakeDurableObject();
    const server = await boot(object);
    const first = await open(object, server);
    await send(server, first, watch('0'));
    await vi.waitFor(() => expect(first.sent.join()).toContain('Exit'));
    expect(first.closed).toEqual([]);

    ended.add('ada');
    const before = first.sent.length;
    await send(server, first, watch('1'));
    await vi.waitFor(() =>
      expect(first.closed).toEqual([{ code: 4001, reason: 'signed out' }]),
    );
    expect(first.sent.slice(before).join()).not.toContain('Chunk');
  });

  it('asks again on waking, so a stream restored for someone gone sends nothing', async () => {
    let here = true;
    const boot = booter(
      Plain,
      Plain.toLayer({
        watch: () => Stream.concat(Stream.make(1), Stream.never),
      }),
      {
        tag: Identity,
        initial: () => Effect.succeed('ada'),
        keep: () =>
          Effect.sync(() =>
            here ? null : { code: 4001, reason: 'signed out' },
          ),
      },
    );
    const object = fakeDurableObject();
    const server = await boot(object);
    const first = await open(object, server);
    await send(server, first, watch('0'));
    await vi.waitFor(() => expect(first.sent.join()).toContain('Chunk'));

    here = false;
    const woken = object.sleep();
    const resumed = woken.sockets[0]!;
    await boot(woken);
    await vi.waitFor(() =>
      expect(resumed.closed).toEqual([{ code: 4001, reason: 'signed out' }]),
    );
    expect(resumed.sent.join()).not.toContain('Chunk');
  });

  it('ends a restored socket whose value cannot be read, when the value is what keeps it', async () => {
    let starts = 0;
    const booterReading = (schema: StoredConnectionSlot<string>['schema']) =>
      booter(
        Plain,
        Plain.toLayer({
          watch: () =>
            Stream.unwrap(
              Effect.sync(() => {
                starts++;
                return Stream.never;
              }),
            ),
        }),
        {
          tag: Identity,
          schema,
          initial: () => Effect.succeed('ada'),
          keep: () => Effect.succeed(null),
        },
      );
    const object = fakeDurableObject();
    const server = await booterReading(Schema.String)(object);
    const first = await open(object, server);
    await send(server, first, watch('0'));
    await vi.waitFor(() => expect(starts).toBe(1));

    const woken = object.sleep();
    await booterReading(Schema.Literal('someone') as never)(woken);
    expect(woken.sockets[0]!.closed).toEqual([
      { code: RESUME_LOST, reason: 'resume lost' },
    ]);
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(starts).toBe(1);
  });

  it('keeps a connection value and headers far larger than a socket can carry', async () => {
    const big = 'x'.repeat(10_000);
    const seen: Array<{ identity: string; token: string | undefined }> = [];
    const boot = booter(
      Group,
      Layer.merge(
        Group.toLayer({ watch: () => Stream.never }),
        Access.layer(({ headers }) =>
          Effect.gen(function* () {
            seen.push({
              identity: yield* Identity,
              token: headers.authorization,
            });
          }),
        ),
      ),
      { tag: Identity, initial: () => Effect.succeed(big) },
    );
    const object = fakeDurableObject();
    const server = await boot(object);
    const first = await open(object, server);
    await send(server, first, watch('0', [['authorization', big]]));
    await vi.waitFor(() => expect(seen).toHaveLength(1));
    expect(
      JSON.stringify(first.socket.deserializeAttachment()).length,
    ).toBeLessThan(100);

    await boot(object.sleep());
    await vi.waitFor(() => expect(seen).toHaveLength(2));
    expect(seen[1]).toEqual({ identity: big, token: big });
  });

  it('closes a socket whose rows are gone, and hard-deletes every row it ends', async () => {
    const boot = booter(
      Plain,
      Plain.toLayer({ watch: () => Stream.make(1, 2) }),
    );
    const object = fakeDurableObject();
    const server = await boot(object);
    const first = await open(object, server);
    expect(rows(object)).toBe(1);
    await send(server, first, watch('1'));
    await vi.waitFor(() => expect(first.sent.join('')).toContain('Exit'));
    expect(rows(object)).toBe(1);
    await Effect.runPromise(server.webSocketClose(first.socket, 1000, 'bye'));
    expect(rows(object)).toBe(0);

    const woken = object.sleep();
    await boot(woken);
    expect(woken.sockets[0]!.closed).toEqual([
      { code: 4000, reason: 'resume lost' },
    ]);
  });

  it('hard-deletes, on boot, the rows of sockets whose close never arrived', async () => {
    const boot = booter(Plain, Plain.toLayer({ watch: () => Stream.never }));
    const object = fakeDurableObject();
    const server = await boot(object);
    const first = await open(object, server);
    await send(server, first, watch('1'));
    const second = await open(object, server);
    await send(server, second, watch('1'));
    await vi.waitFor(() => expect(rows(object)).toBe(4));

    const woken = object.sleep([second]);
    await boot(woken);
    expect(rows(woken)).toBe(2);
  });
});
