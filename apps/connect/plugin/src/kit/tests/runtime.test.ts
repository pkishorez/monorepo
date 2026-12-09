import { Effect, Layer, Ref, Schedule, Stream, SubscriptionRef } from 'effect';
import { describe, expect, it } from 'vitest';
import { KEY_HEADER } from '../../contract/link/index.js';
import type { Reached } from '../../contract/page/index.js';
import {
  asksAgain,
  instancesOf,
  linkKey,
  linkOver,
  linkUrl,
  loadCode,
  lend,
  memoryCodeCache,
  phaseOf,
  type Reaching,
  reachLoop,
  type ReachMemory,
  type ReachRefused,
  refusedOf,
  type SavedReach,
  signInUrl,
  storageMemory,
} from '../page-runtime.js';

const HASH = 'a'.repeat(64);
const OLD = 'b'.repeat(64);

const reached = (more: Partial<Reached> = {}): Reached => ({
  plugin: 'todos',
  title: 'Todos',
  code: {
    hash: HASH,
    base: 'https://connect.kishore.app/registry/packages/aaa',
    withKey: false,
    files: {},
  },
  computers: [
    {
      id: 'ada',
      name: 'Ada-MacBook',
      reachable: true,
      url: 'https://ada.tunnel.kishore.computer/',
      key: 'todos.ada-key',
      instances: [
        {
          plugin: 'todos',
          name: 'default',
          hash: HASH,
          status: { _tag: 'Ready' },
        },
        { plugin: 'todos', name: 'work', hash: OLD, status: { _tag: 'Ready' } },
        {
          plugin: 'notes',
          name: 'default',
          hash: OLD,
          status: { _tag: 'Ready' },
        },
      ],
    },
    {
      id: 'nas',
      name: 'Basement NAS',
      reachable: false,
      url: null,
      key: 'todos.nas-key',
      instances: [
        {
          plugin: 'todos',
          name: 'default',
          hash: HASH,
          status: { _tag: 'Ready' },
        },
      ],
    },
  ],
  ...more,
});

const memoryOf = (start: SavedReach | null = null) => {
  let kept = start;
  const memory: ReachMemory = {
    read: Effect.sync(() => kept),
    write: (saved) =>
      Effect.sync(() => {
        kept = saved;
      }),
    clear: Effect.sync(() => {
      kept = null;
    }),
  };
  return { memory, kept: () => kept };
};

const until = <A>(
  reaching: SubscriptionRef.SubscriptionRef<Reaching>,
  test: (now: Reaching) => now is Extract<Reaching, A>,
) =>
  SubscriptionRef.changes(reaching).pipe(
    Stream.filter(test),
    Stream.runHead,
    Effect.timeout('2 seconds'),
  );

const run = <A, E>(effect: Effect.Effect<A, E, import('effect').Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

describe('the Reach loop', () => {
  it('shows what Connect answers, keeps it, and asks again at once when told', () =>
    run(
      Effect.gen(function* () {
        const asked = yield* Ref.make(0);
        const { memory, kept } = memoryOf();
        const loop = yield* reachLoop({
          ask: Effect.as(
            Ref.update(asked, (n) => n + 1),
            reached(),
          ),
          signIn: Effect.succeed(null),
          memory,
          every: '1 hour',
          calm: '1 millis',
        });
        const first = yield* until(
          loop.reaching,
          (now): now is Extract<Reaching, { _tag: 'Reached' }> =>
            now._tag === 'Reached',
        );
        expect(first).toMatchObject({ value: { live: true } });
        expect(kept()?.reached.title).toBe('Todos');
        yield* Effect.sleep('20 millis');
        yield* loop.reask;
        yield* Ref.get(asked).pipe(
          Effect.flatMap((n) =>
            n >= 2 ? Effect.void : Effect.fail('not yet'),
          ),
          Effect.retry(Schedule.spaced('5 millis')),
          Effect.timeout('2 seconds'),
        );
      }),
    ));

  it('says who must sign in, with where, and forgets the saved answer', () =>
    run(
      Effect.gen(function* () {
        const { memory, kept } = memoryOf({ reached: reached(), savedAt: 1 });
        const loop = yield* reachLoop({
          ask: Effect.fail<ReachRefused>('SignedOut'),
          signIn: Effect.succeed('https://auth.kishore.app/login'),
          memory,
          every: '1 hour',
        });
        expect((yield* SubscriptionRef.get(loop.reaching))._tag).toBe(
          'Reached',
        );
        const signedOut = yield* until(
          loop.reaching,
          (now): now is Extract<Reaching, { _tag: 'SignedOut' }> =>
            now._tag === 'SignedOut',
        );
        expect(signedOut).toMatchObject({
          value: { signIn: 'https://auth.kishore.app/login' },
        });
        expect(kept()).toBeNull();
      }),
    ));

  it('keeps showing the saved answer, not live, while Connect cannot be reached', () =>
    run(
      Effect.gen(function* () {
        const { memory } = memoryOf({ reached: reached(), savedAt: 7 });
        const loop = yield* reachLoop({
          ask: Effect.fail<ReachRefused>('Unreachable'),
          signIn: Effect.succeed(null),
          memory,
          every: '1 hour',
        });
        yield* Effect.sleep('20 millis');
        expect(yield* SubscriptionRef.get(loop.reaching)).toMatchObject({
          _tag: 'Reached',
          live: false,
          savedAt: 7,
        });
      }),
    ));

  it('is offline with nothing saved and Connect unreachable', () =>
    run(
      Effect.gen(function* () {
        const loop = yield* reachLoop({
          ask: Effect.fail<ReachRefused>('Unreachable'),
          signIn: Effect.succeed(null),
          memory: memoryOf().memory,
          every: '1 hour',
        });
        const offline = yield* until(
          loop.reaching,
          (now): now is Extract<Reaching, { _tag: 'Offline' }> =>
            now._tag === 'Offline',
        );
        expect(offline._tag).toBe('Some');
      }),
    ));

  it('reads why Connect refused', () => {
    expect(refusedOf({ _tag: 'Unauthenticated' })).toBe('SignedOut');
    expect(refusedOf({ _tag: 'NotAPage' })).toBe('NotAPage');
    expect(refusedOf(new Error('fetch failed'))).toBe('Unreachable');
    expect(
      signInUrl(
        'https://auth.kishore.app',
        'https://todos-plugin.kishore.app/a',
      ),
    ).toBe(
      'https://auth.kishore.app/login?return_to=https%3A%2F%2Ftodos-plugin.kishore.app%2Fa',
    );
  });

  it('keeps its answer in storage, and reads nothing from a broken one', async () => {
    const items = new Map<string, string>();
    const storage = {
      getItem: (key: string) => items.get(key) ?? null,
      setItem: (key: string, value: string) => void items.set(key, value),
      removeItem: (key: string) => void items.delete(key),
    };
    const memory = storageMemory(storage, 'reach');
    await Effect.runPromise(memory.write({ reached: reached(), savedAt: 3 }));
    expect(await Effect.runPromise(memory.read)).toEqual({
      reached: reached(),
      savedAt: 3,
    });
    items.set('reach', '{"nope":1}');
    expect(await Effect.runPromise(memory.read)).toBeNull();
  });
});

describe('a link to an Instance', () => {
  it('goes to its Computer’s tunnel, at the Release the page was built for, with the plugin key', () => {
    expect(linkUrl(reached(), { computer: 'ada', name: 'default' }, HASH)).toBe(
      `wss://ada.tunnel.kishore.computer/plugins/todos/default/${HASH}/rpc`,
    );
    expect(
      linkUrl(reached(), { computer: 'nas', name: 'default' }, HASH),
    ).toBeNull();
    expect(linkKey(reached(), { computer: 'ada', name: 'default' })).toBe(
      'todos.ada-key',
    );
  });

  it('asks Connect again when the tunnel refuses its key or Release, or fails', () => {
    expect(asksAgain({ code: 4401, reason: '' })).toBe(true);
    expect(asksAgain({ code: 4409, reason: '' })).toBe(true);
    expect(asksAgain({ code: 1006, reason: '' })).toBe(true);
    expect(asksAgain({ code: 1000, reason: '' })).toBe(false);
  });

  it('opens on the current answer and asks again once the socket closes with 4401', () =>
    run(
      Effect.gen(function* () {
        const reaching = yield* SubscriptionRef.make<Reaching>({
          _tag: 'Reached',
          reached: reached(),
          live: true,
          savedAt: 1,
        });
        const asked = yield* Ref.make(0);
        const opened: Array<{ url: string; protocols: unknown }> = [];
        const dial = (url: string, protocols: Array<string> | undefined) => {
          opened.push({ url, protocols });
          const socket = new EventTarget() as EventTarget &
            Record<string, unknown>;
          Object.assign(socket, {
            readyState: 0,
            protocol: '',
            binaryType: 'arraybuffer',
            send: () => undefined,
            close: () => undefined,
          });
          setTimeout(() => {
            const closed = new Event('close') as Event & {
              code: number;
              reason: string;
              wasClean: boolean;
            };
            Object.assign(closed, { code: 4401, reason: '', wasClean: true });
            socket.dispatchEvent(closed);
          }, 5);
          return socket as never;
        };
        const link = linkOver({
          reaching,
          reask: Ref.update(asked, (n) => n + 1),
          dial,
        })({ computer: 'ada', name: 'default' }, HASH);
        yield* Layer.build(link);
        yield* Ref.get(asked).pipe(
          Effect.flatMap((n) =>
            n >= 1 ? Effect.void : Effect.fail('not yet'),
          ),
          Effect.retry(Schedule.spaced('5 millis')),
          Effect.timeout('2 seconds'),
        );
        expect(opened[0]).toEqual({
          url: `wss://ada.tunnel.kishore.computer/plugins/todos/default/${HASH}/rpc`,
          protocols: ['ke-connect', 'key.todos.ada-key'],
        });
      }),
    ));
});

describe('what the page reaches', () => {
  it('lists only this Plugin’s Instances, reachable only at its Release on a reachable Computer', () => {
    const listed = instancesOf(
      { _tag: 'Reached', reached: reached(), live: true, savedAt: 5 },
      HASH,
    );
    expect(listed.online).toBe(true);
    expect(listed.origins).toEqual({
      ada: 'https://ada.tunnel.kishore.computer/',
      nas: null,
    });
    expect(
      listed.computers.map(({ id, instances }) => [
        id,
        instances.map(({ name, reachable }) => `${name}:${reachable}`),
      ]),
    ).toEqual([
      ['ada', ['default:true', 'work:false']],
      ['nas', ['default:false']],
    ]);
  });

  it('reaches nothing while Connect has not answered lately', () => {
    const listed = instancesOf(
      { _tag: 'Reached', reached: reached(), live: false, savedAt: 5 },
      HASH,
    );
    expect(listed.online).toBe(false);
    expect(
      listed.computers.flatMap(({ instances }) =>
        instances.map((i) => i.reachable),
      ),
    ).toEqual([false, false, false]);
  });
});

describe('the page’s phase', () => {
  const actions = { signIn: () => undefined, retry: () => undefined };

  it('opens, then asks to sign in, then says when no Computer runs the Plugin', () => {
    expect(phaseOf({ _tag: 'Checking' }, { _tag: 'Idle' }, actions)._tag).toBe(
      'Opening',
    );
    expect(
      phaseOf({ _tag: 'SignedOut', signIn: null }, { _tag: 'Idle' }, actions)
        ._tag,
    ).toBe('SignedOut');
    expect(
      phaseOf(
        {
          _tag: 'Reached',
          reached: reached({ computers: [] }),
          live: true,
          savedAt: 1,
        },
        { _tag: 'Idle' },
        actions,
      ),
    ).toEqual({ _tag: 'NoComputer', title: 'Todos' });
  });

  it('cannot reach the Computers when its code cannot be downloaded', () => {
    const phase = phaseOf(
      { _tag: 'Reached', reached: reached(), live: true, savedAt: 1 },
      { _tag: 'Failed', hash: HASH, why: 'gone', away: true, crashed: false },
      actions,
    );
    expect(phase).toMatchObject({
      _tag: 'Unreachable',
      computers: ['Ada-MacBook', 'Basement NAS'],
    });
  });
});

describe('a page’s code', () => {
  const bytes = new TextEncoder().encode('export default 1;');
  it('is fetched with the plugin key from a Computer registry, and refused when its sha256 differs', async () => {
    const sent: Array<Record<string, string>> = [];
    const fetched = (async (_url: string, init?: RequestInit) => {
      sent.push((init?.headers ?? {}) as Record<string, string>);
      return new Response(bytes);
    }) as typeof fetch;
    const local = reached({
      code: {
        hash: HASH,
        base: 'https://ada.tunnel.kishore.computer/registry/packages/x',
        withKey: true,
        files: { 'ui.mjs': 'c'.repeat(64) },
      },
    });
    const exit = await Effect.runPromiseExit(
      loadCode(
        { lender: lend({} as never), cache: memoryCodeCache(), fetch: fetched },
        local.code!,
        local,
      ),
    );
    expect(sent).toEqual([{ [KEY_HEADER]: 'todos.ada-key' }]);
    expect(exit._tag).toBe('Failure');
    expect(JSON.stringify(exit)).toContain('is not the file its Package names');
  });

  it('says the Computer is away when its code cannot be downloaded', async () => {
    const failing = (() =>
      Promise.reject(new Error('offline'))) as typeof fetch;
    const exit = await Effect.runPromiseExit(
      loadCode(
        { lender: lend({} as never), cache: memoryCodeCache(), fetch: failing },
        {
          hash: HASH,
          base: 'https://x',
          withKey: false,
          files: { 'ui.mjs': HASH },
        },
        reached(),
      ),
    );
    expect(JSON.stringify(exit)).toContain('"away":true');
  });

  it('links each shared module it imports to the one the page lends', async () => {
    const lender = lend({
      react: () =>
        Promise.resolve({
          useState: 1,
          default: { useState: 1, version: '19' },
        }),
    } as never);
    const code = await lender.linked(
      `import { useState } from "connect-shared:react"; export default useState;`,
    );
    expect(code).not.toContain('connect-shared:react');
    expect(code).toMatch(/from "blob:/);
  });
});
