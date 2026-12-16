import { Effect, Exit, Fiber, Option, Scope, Stream } from 'effect';
import { TestClock } from 'effect/testing';
import { describe, expect, it } from 'vitest';
import { HOST_API_GENERATION } from '@kestack/connect-plugin-contract/server';
import { SignInFailed } from '../../services/sign-in/contract/index.js';
import {
  ADA,
  answering,
  eventually,
  plugin,
  start,
  world,
} from './fixtures/world.js';

const run = <A, E>(effect: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

const timed = <A, E>(effect: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(
    Effect.scoped(effect).pipe(Effect.provide(TestClock.layer())),
  );

const passUntil = (done: () => boolean) =>
  Effect.gen(function* () {
    for (let step = 0; step < 5_000 && !done(); step++) {
      yield* TestClock.adjust('10 millis');
      yield* Effect.promise(() => new Promise((ready) => setImmediate(ready)));
    }
    expect(done()).toBe(true);
  });

type Root = ReturnType<Effect.Success<ReturnType<typeof start>>['now']>;

const pluginsOf = (root: Root) => {
  if (root._tag !== 'SignedIn') throw new Error('Connect is not signed in');
  return root.children.plugins;
};

const childrenOf = (root: Root) =>
  root._tag === 'SignedIn'
    ? Object.values(root.children.plugins.children.plugins)
    : [];

describe('signing in', () => {
  it('signs in with a device code the first time, then runs the Tunnel', () =>
    run(
      Effect.gen(function* () {
        const host = world();
        const { now } = yield* start(host);
        yield* eventually(() => expect(now().state._tag).toBe('SignedIn'));
        expect(host.events.slice(0, 2)).toEqual(['saved', 'signIn']);
        yield* eventually(() =>
          expect(host.events).toContain('open https://t1.trycloudflare.com'),
        );
      }),
    ));

  it('uses the saved Sign-in without asking again', () =>
    run(
      Effect.gen(function* () {
        const host = world({ saved: ADA });
        const { now } = yield* start(host);
        yield* eventually(() => expect(now().state._tag).toBe('SignedIn'));
        expect(host.events).not.toContain('signIn');
      }),
    ));

  it('stops, saying why, when signing in fails', () =>
    run(
      Effect.gen(function* () {
        const host = world({
          signIn: Effect.fail(new SignInFailed({ message: 'cancelled' })),
        });
        const { stopped } = yield* start(host);
        expect(yield* stopped).toEqual({ _tag: 'Failed', reason: 'cancelled' });
        expect(host.events).not.toContain('listen');
      }),
    ));
});

describe('the Heartbeat', () => {
  it('reports the key as soon as the port opens, and the address once the tunnel is up', () =>
    run(
      Effect.gen(function* () {
        const host = world({ saved: ADA });
        yield* start(host);
        yield* eventually(() =>
          expect(
            host.reports.some(
              (report) => report.url === 'https://t1.trycloudflare.com',
            ),
          ).toBe(true),
        );
        const first = host.reports[0]!;
        expect(first).toMatchObject({
          id: 'connection-1',
          name: 'Ada-MacBook',
          version: '1.0.0',
        });
        expect(first.key.length).toBeGreaterThan(20);
      }),
    ));

  it('keeps reporting every heartbeatEvery', () =>
    run(
      Effect.gen(function* () {
        const host = world({ saved: ADA });
        yield* start(host);
        yield* eventually(() => expect(host.reports.length).toBeGreaterThan(5));
      }),
    ));

  it('is quiet between Heartbeats, and soon sends again one that was not sent', () =>
    timed(
      Effect.gen(function* () {
        const answered = answering(plugin('code', 'a'));
        let sends = true;
        const host = world({
          saved: ADA,
          answer: () =>
            sends ? answered() : { _tag: 'Unsent', problem: 'offline' },
        });
        yield* start(host, {
          heartbeatEvery: 5 * 60_000,
          tunnel: { reachEvery: 60 * 60_000 },
        });
        yield* passUntil(() => host.running().includes('code@a'));
        const pass = (time: '15 seconds' | '4 minutes' | '1 minute') =>
          Effect.andThen(
            TestClock.adjust(time),
            Effect.promise(() => new Promise((done) => setTimeout(done, 20))),
          );
        yield* pass('15 seconds');
        const before = host.reports.length;
        yield* pass('4 minutes');
        expect(host.reports.length).toBe(before);
        sends = false;
        yield* pass('1 minute');
        const tried = host.reports.length;
        expect(tried).toBeGreaterThan(before);
        yield* pass('15 seconds');
        expect(host.reports.length).toBe(tried + 1);
        sends = true;
        yield* pass('15 seconds');
        yield* pass('4 minutes');
        expect(host.reports.length).toBe(tried + 2);
      }),
    ));

  it('notes when Cloud first answers a Heartbeat, which is when it is ready', () =>
    run(
      Effect.gen(function* () {
        let sends = false;
        const answered = answering();
        const host = world({
          saved: ADA,
          answer: () =>
            sends ? answered() : { _tag: 'Unsent', problem: 'offline' },
        });
        const { now } = yield* start(host, { heartbeatEvery: 20 });
        yield* eventually(() => expect(host.reports.length).toBeGreaterThan(1));
        expect(now().model.answeredAt).toBeNull();
        sends = true;
        yield* eventually(() => expect(now().model.answeredAt).not.toBeNull());
        const first = now().model.answeredAt;
        const reported = host.reports.length;
        yield* eventually(() =>
          expect(host.reports.length).toBeGreaterThan(reported + 1),
        );
        expect(now().model.answeredAt).toBe(first);
      }),
    ));

  it('says its address is gone when it stops', () =>
    run(
      Effect.gen(function* () {
        const host = world({ saved: ADA });
        const scope = yield* Scope.make();
        yield* Scope.provide(start(host, { heartbeatEvery: 60_000 }), scope);
        yield* eventually(() =>
          expect(host.reports.at(-1)?.url).toBe('https://t1.trycloudflare.com'),
        );
        yield* Scope.close(scope, Exit.void);
        expect(host.reports.at(-1)?.url).toBeNull();
      }),
    ));

  it('tells its live line each Plugin, and reports when Cloud asks', () =>
    run(
      Effect.gen(function* () {
        const host = world({
          saved: ADA,
          answer: answering(plugin('code', 'a')),
        });
        yield* start(host, { heartbeatEvery: 60_000 });
        yield* eventually(() => expect(host.running()).toEqual(['code@a']));
        const first = (name: string) =>
          host
            .server()!
            .live(name)
            .pipe(Stream.runHead, Effect.map(Option.getOrThrow));
        expect(yield* first('connect')).toMatchObject({
          code: { version: 'a' },
        });
        expect(yield* first('code')).toMatchObject({ code: { version: 'a' } });
        expect(yield* first('notes')).toEqual({});
        const before = host.reports.length;
        yield* host.server()!.report;
        yield* eventually(() =>
          expect(host.reports.length).toBeGreaterThan(before),
        );
      }),
    ));

  it('runs the Plugins Cloud lists for it, and nothing before it answers', () =>
    run(
      Effect.gen(function* () {
        const host = world({
          saved: ADA,
          answer: answering(plugin('code', 'a')),
        });
        yield* start(host);
        yield* eventually(() => expect(host.running()).toEqual(['code@a']));
        expect(host.events.indexOf('start code@a on process')).toBeGreaterThan(
          host.events.indexOf('listen'),
        );
      }),
    ));

  it('runs each Plugin on its Runner, once', () =>
    run(
      Effect.gen(function* () {
        const host = world({
          saved: ADA,
          answer: answering(
            plugin('code', 'a', { runner: 'docker' }),
            plugin('notes', 'b'),
          ),
        });
        yield* start(host);
        yield* eventually(() =>
          expect(host.running()).toEqual(['code@a', 'notes@b']),
        );
        expect(host.events).toContain('start code@a on docker');
      }),
    ));

  it('moves each Plugin’s old default folder up before it runs any Plugin, and says what it left', () =>
    run(
      Effect.gen(function* () {
        const host = world({
          saved: ADA,
          answer: answering(plugin('code', 'a')),
          moveFails: 2,
          moved: {
            moved: ['code/default/data'],
            left: ['code/work'],
            packages: [],
          },
        });
        yield* start(host);
        yield* eventually(() => expect(host.running()).toEqual(['code@a']));
        expect(host.moves()).toEqual([
          '/share/kestack/connect/main',
          '/share/kestack/connect/main',
          '/share/kestack/connect/main',
        ]);
        expect(
          host.warnings.filter((line) =>
            line.startsWith('Left code/work alone'),
          ),
        ).toHaveLength(1);
      }),
    ));

  it('tells the data folder which Release starts, with its tables, before it starts', () =>
    run(
      Effect.gen(function* () {
        const host = world({
          saved: ADA,
          answer: answering(plugin('code', 'a'), plugin('todos', 'b')),
          published: { 'todos@b': { tables: 'todos-1' } },
        });
        yield* start(host);
        yield* eventually(() =>
          expect(host.running()).toEqual(['code@a', 'todos@b']),
        );
        expect(
          host
            .begun()
            .map(({ home, version, tables, fresh }) => ({
              data: home.data,
              version,
              tables,
              fresh,
            }))
            .sort((x, y) => (x.data < y.data ? -1 : 1)),
        ).toEqual([
          {
            data: '/share/kestack/connect/main/plugins/code/data',
            version: 'a',
            tables: null,
            fresh: false,
          },
          {
            data: '/share/kestack/connect/main/plugins/todos/data',
            version: 'b',
            tables: 'todos-1',
            fresh: false,
          },
        ]);
      }),
    ));

  it('swaps a Plugin for its new Version, stopping the old one first, and stops one no longer listed', () =>
    run(
      Effect.gen(function* () {
        const host = world({
          saved: ADA,
          answer: answering(plugin('code', 'a'), plugin('notes', 'e')),
        });
        yield* start(host);
        yield* eventually(() =>
          expect(host.running()).toEqual(['code@a', 'notes@e']),
        );
        host.state.answer = answering(plugin('code', 'b'));
        yield* eventually(() => expect(host.running()).toEqual(['code@b']));
        expect(host.events.indexOf('stop code@a')).toBeLessThan(
          host.events.indexOf('start code@b on process'),
        );
        expect(host.events).toContain('stop notes@e');
      }),
    ));

  it('does not run a stopped Plugin, and says it is Stopped', () =>
    run(
      Effect.gen(function* () {
        const host = world({
          saved: ADA,
          answer: answering(plugin('code', 'a', { running: false })),
        });
        const { now } = yield* start(host);
        yield* eventually(() =>
          expect(now().model.plugins['code']?.status).toEqual({
            _tag: 'Stopped',
          }),
        );
        expect(childrenOf(now())).toEqual([]);
        expect(host.events.some((event) => event.startsWith('start'))).toBe(
          false,
        );
        host.state.answer = answering(plugin('code', 'a'));
        yield* eventually(() => expect(host.running()).toEqual(['code@a']));
      }),
    ));

  it('keeps everything running when a Report is not sent', () =>
    run(
      Effect.gen(function* () {
        const host = world({
          saved: ADA,
          answer: (count) =>
            count < 3
              ? answering(plugin('code', 'a'))()
              : { _tag: 'Unsent', problem: 'offline' },
        });
        const { now } = yield* start(host);
        yield* eventually(() => expect(host.reports.length).toBeGreaterThan(6));
        expect(now().state._tag).toBe('SignedIn');
        expect(host.running()).toEqual(['code@a']);
      }),
    ));

  it('neither runs nor reports a Plugin turned off', () =>
    run(
      Effect.gen(function* () {
        const host = world({
          saved: ADA,
          answer: answering(
            plugin('code', 'a'),
            plugin('notes', 'b', { on: false }),
          ),
        });
        const { now } = yield* start(host);
        yield* eventually(() => expect(host.running()).toEqual(['code@a']));
        yield* eventually(() =>
          expect(Object.keys(host.reports.at(-1)?.plugins ?? {})).toEqual([
            'code',
          ]),
        );
        expect(pluginsOf(now()).model.runs['notes']).toBeUndefined();
      }),
    ));

  it('stops the Tunnel and every Plugin when signed out, then signs in again', () =>
    run(
      Effect.gen(function* () {
        let signedOut = false;
        const host = world({
          saved: ADA,
          answer: () =>
            signedOut
              ? { _tag: 'SignedOut' }
              : answering(plugin('code', 'a'))(),
        });
        const { now } = yield* start(host);
        yield* eventually(() => expect(host.running()).toEqual(['code@a']));
        signedOut = true;
        yield* eventually(() => expect(host.events).toContain('signInAgain'));
        expect(host.events).toContain('stop code@a');
        expect(host.events).toContain('unlisten');
        signedOut = false;
        yield* eventually(() => expect(host.running()).toEqual(['code@a']));
        expect(now().state._tag).toBe('SignedIn');
      }),
    ));

  it('refuses to carry on as another User after signing in again', () =>
    run(
      Effect.gen(function* () {
        const host = world({
          saved: ADA,
          signInAgain: Effect.succeed({ id: 'bob', email: 'bob@kestack.test' }),
          answer: () => ({ _tag: 'SignedOut' }),
        });
        const { stopped } = yield* start(host);
        const why = yield* stopped;
        expect(why._tag).toBe('Failed');
        expect(why._tag === 'Failed' && why.reason).toMatch(/bob@kestack.test/);
      }),
    ));

  it('waits longer each time the new Sign-in is refused at once', () =>
    run(
      Effect.gen(function* () {
        const host = world({
          saved: ADA,
          answer: () => ({ _tag: 'SignedOut' }),
        });
        const { now } = yield* start(host);
        yield* eventually(
          () =>
            expect(
              host.events.filter((event) => event === 'signInAgain').length,
            ).toBeGreaterThanOrEqual(3),
          5_000,
        );
        expect(now().model.signIn.refusals).toBeGreaterThanOrEqual(3);
      }),
    ));

  it('stops as Removed when the Connection was removed in the app', () =>
    run(
      Effect.gen(function* () {
        const host = world({ saved: ADA, answer: () => ({ _tag: 'Removed' }) });
        const { stopped } = yield* start(host);
        expect(yield* stopped).toEqual({ _tag: 'Removed' });
      }),
    ));

  it('stops as Outdated, with Cloud’s line', () =>
    run(
      Effect.gen(function* () {
        const host = world({
          saved: ADA,
          answer: () => ({ _tag: 'Outdated', line: 'update ke-connect' }),
        });
        const { stopped } = yield* start(host);
        expect(yield* stopped).toEqual({
          _tag: 'Outdated',
          line: 'update ke-connect',
        });
      }),
    ));
});

describe('the Tunnel', () => {
  it('stops everything when the local port cannot be opened', () =>
    run(
      Effect.gen(function* () {
        const host = world({ saved: ADA, portFails: true });
        const { stopped } = yield* start(host);
        expect(yield* stopped).toEqual({
          _tag: 'Failed',
          reason: 'port 1 is taken',
        });
      }),
    ));

  it(
    'opens the tunnel again after it failed to open',
    () =>
      run(
        Effect.gen(function* () {
          const host = world({ saved: ADA, openFails: 1 });
          const { now } = yield* start(host);
          yield* eventually(
            () =>
              expect(host.events).toContain(
                'open https://t2.trycloudflare.com',
              ),
            8_000,
          );
          const tunnel = now();
          expect(tunnel.state._tag).toBe('SignedIn');
        }),
      ),
    10_000,
  );

  it('starts the tunnel again after three checks in a row cannot reach it', () =>
    run(
      Effect.gen(function* () {
        const host = world({ saved: ADA });
        yield* start(host);
        yield* eventually(() =>
          expect(host.events).toContain('open https://t1.trycloudflare.com'),
        );
        yield* eventually(() => expect(host.state.checks).toBeGreaterThan(1));
        host.state.reachable = false;
        yield* eventually(() =>
          expect(host.events).toContain('close https://t1.trycloudflare.com'),
        );
        host.state.reachable = true;
        yield* eventually(() =>
          expect(host.events).toContain('open https://t2.trycloudflare.com'),
        );
        yield* eventually(() =>
          expect(host.reports.at(-1)?.url).toBe('https://t2.trycloudflare.com'),
        );
      }),
    ));

  it('makes a new key every rotateKeyEvery and reports it at once', () =>
    run(
      Effect.gen(function* () {
        const host = world({ saved: ADA });
        yield* start(host, {
          heartbeatEvery: 60_000,
          tunnel: { rotateKeyEvery: 50 },
        });
        yield* eventually(() =>
          expect(new Set(host.reports.map((r) => r.key)).size).toBeGreaterThan(
            2,
          ),
        );
        const server = host.server()!;
        expect(server.keys()[0]).toBe(host.reports.at(-1)!.key);
      }),
    ));

  it('still takes the key before the last one for a while after it rotates', () =>
    run(
      Effect.gen(function* () {
        const host = world({ saved: ADA });
        yield* start(host, {
          heartbeatEvery: 60_000,
          tunnel: { rotateKeyEvery: 200 },
        });
        yield* eventually(() => {
          const sent = [...new Set(host.reports.map((r) => r.key))];
          expect(sent.length).toBeGreaterThan(1);
          expect(host.server()!.keys()).toEqual([sent.at(-1), sent.at(-2)]);
        });
      }),
    ));

  it('lets go of the key before the last one two minutes after it rotates', () =>
    timed(
      Effect.gen(function* () {
        const host = world({ saved: ADA });
        yield* start(host, {
          heartbeatEvery: 60 * 60_000,
          tunnel: { rotateKeyEvery: 10 * 60_000, reachEvery: 60 * 60_000 },
        });
        yield* passUntil(() => host.server()?.keys().length === 1);
        const [first] = host.server()!.keys();
        yield* TestClock.adjust('10 minutes');
        yield* passUntil(() => host.server()!.keys().length === 2);
        expect(host.server()!.keys()[1]).toBe(first);
        yield* TestClock.adjust('119 seconds');
        expect(host.server()!.keys()).toHaveLength(2);
        yield* passUntil(() => host.server()!.keys().length === 1);
        expect(host.server()!.keys()[0]).not.toBe(first);
      }),
    ));

  it('routes a call to a Plugin’s package, and to its process once it is prepared', () =>
    run(
      Effect.gen(function* () {
        const host = world({
          saved: ADA,
          answer: answering(plugin('code', 'a')),
        });
        yield* start(host);
        yield* eventually(() => expect(host.running()).toEqual(['code@a']));
        const server = host.server()!;
        yield* eventually(() =>
          expect(server.route('code')).toEqual({
            folder: '/cache/packages/code/a',
            process: { port: 41000, token: host.token('code@a') },
          }),
        );
        expect(server.route('notes')).toBeNull();
        expect(server.computer()).toBe('connection-1');
      }),
    ));
});

const code = answering(plugin('code', 'a'));

describe('a Plugin', () => {
  it('goes from Preparing through Starting to Ready, and Connect keeps and reports its Status', () =>
    run(
      Effect.gen(function* () {
        const host = world({ saved: ADA, answer: code });
        const { now } = yield* start(host);
        yield* eventually(() =>
          expect(childrenOf(now()).map((each) => each.state._tag)).toEqual([
            'Ready',
          ]),
        );
        expect(now().model.plugins['code']?.status).toEqual({
          _tag: 'Ready',
        });
        yield* eventually(() =>
          expect(
            host.reports.some(
              (report) => report.plugins['code']?.status._tag === 'Ready',
            ),
          ).toBe(true),
        );
      }),
    ));

  it('starts again after a crash, waiting longer each time, and is Failed once it crashed four times in a row', () =>
    timed(
      Effect.gen(function* () {
        const host = world({ saved: ADA, answer: code });
        const { now } = yield* start(host, { heartbeatEvery: 60_000 });
        const starts = () =>
          host.events.filter((event) => event.startsWith('start code@')).length;
        const stateOf = () => childrenOf(now())[0]?.state;
        for (const times of [1, 2, 3]) {
          yield* passUntil(() => stateOf()?._tag === 'Ready');
          expect(starts()).toBe(times);
          yield* host.crash('code@a', 3);
          yield* passUntil(() => stateOf()?._tag === 'Crashed');
          expect(now().model.plugins['code']?.status).toEqual({
            _tag: 'Starting',
            line: 'It exited with 3. Starting again…',
          });
        }
        yield* passUntil(() => stateOf()?._tag === 'Ready');
        yield* host.crash('code@a', 3);
        yield* passUntil(() => stateOf()?._tag === 'Failed');
        expect(stateOf()).toMatchObject({
          why: 'exited with 3, 4 times in a row',
          log: ['crashed'],
        });
        yield* TestClock.adjust('5 minutes');
        expect(starts()).toBe(4);
      }),
    ));

  it('waits for its new start to say it is ready after a crash, not what the last one said', () =>
    timed(
      Effect.gen(function* () {
        const host = world({ saved: ADA, answer: code });
        const { now } = yield* start(host, { heartbeatEvery: 60_000 });
        const stateOf = () => childrenOf(now())[0]?.state;
        yield* passUntil(() => stateOf()?._tag === 'Ready');
        Object.assign(host.host()!, { setStatus: () => Effect.void });
        yield* host.crash('code@a', 3);
        yield* passUntil(() => stateOf()?._tag === 'Crashed');
        yield* passUntil(() => stateOf()?._tag === 'Starting');
        yield* TestClock.adjust('5 seconds');
        expect(stateOf()?._tag).toBe('Starting');
      }),
    ));

  it('is Failed with every check that failed, before its data is touched, and runs once they pass', () =>
    timed(
      Effect.gen(function* () {
        const host = world({
          saved: ADA,
          answer: code,
          published: { 'code@a': { checks: true } },
          missing: { 'code@a': ['Install git.', 'Install node.'] },
        });
        const { now } = yield* start(host, { heartbeatEvery: 60_000 });
        const statusOf = () => now().model.plugins['code']?.status;
        yield* passUntil(() => statusOf()?._tag === 'Failed');
        expect(statusOf()).toEqual({
          _tag: 'Failed',
          why: 'Install git.\nInstall node.',
        });
        expect(host.begun()).toEqual([]);
        host.state.missing = { 'code@a': ['Install node.'] };
        yield* TestClock.adjust('1 minute');
        yield* passUntil(() => {
          const status = statusOf();
          return status?._tag === 'Failed' && status.why === 'Install node.';
        });
        host.state.missing = {};
        yield* TestClock.adjust('1 minute');
        yield* passUntil(() => statusOf()?._tag === 'Ready');
      }),
    ));

  it('runs its checks again at once when Cloud forwards a restart', () =>
    run(
      Effect.gen(function* () {
        const host = world({
          saved: ADA,
          answer: code,
          published: { 'code@a': { checks: true } },
          missing: { 'code@a': ['Install git.'] },
        });
        const { now } = yield* start(host);
        yield* eventually(() =>
          expect(childrenOf(now())[0]?.state._tag).toBe('Failed'),
        );
        host.state.missing = {};
        yield* host.server()!.restart('notes');
        yield* host.server()!.restart('code');
        yield* eventually(() => expect(host.running()).toEqual(['code@a']));
        expect(pluginsOf(now()).model.restarts).toEqual({ code: 1 });
      }),
    ));

  it('keeps the Version it runs while a newer one fails its checks here, and says why', () =>
    run(
      Effect.gen(function* () {
        const host = world({
          saved: ADA,
          answer: code,
          published: { 'code@b': { checks: true } },
          missing: { 'code@b': ['Install git.'] },
        });
        const { now } = yield* start(host);
        yield* eventually(() => expect(host.running()).toEqual(['code@a']));
        host.state.answer = answering(plugin('code', 'b'));
        yield* eventually(() =>
          expect(now().model.plugins['code']).toMatchObject({
            version: 'a',
            status: { _tag: 'Ready' },
            update: 'b not taken yet: Install git.',
          }),
        );
        expect(host.running()).toEqual(['code@a']);
        expect(host.events).not.toContain('stop code@a');
        host.state.missing = {};
        yield* host.server()!.restart('code');
        yield* eventually(() => expect(host.running()).toEqual(['code@b']));
        expect(now().model.plugins['code']?.update).toBeNull();
      }),
    ));

  it('keeps the Version it runs in Docker while a newer one cannot run there', () =>
    run(
      Effect.gen(function* () {
        const docker = (version: string) =>
          answering(plugin('code', version, { runner: 'docker' }));
        const host = world({
          saved: ADA,
          answer: docker('a'),
          published: { 'code@b': { runs: ['process'] } },
        });
        const { now } = yield* start(host);
        yield* eventually(() => expect(host.running()).toEqual(['code@a']));
        host.state.answer = docker('b');
        yield* eventually(() =>
          expect(now().model.plugins['code']).toMatchObject({
            version: 'a',
            status: { _tag: 'Ready' },
            update: 'b not taken yet: It cannot run in Docker.',
          }),
        );
      }),
    ));

  it('runs in Docker when that is all its Release allows, and not at all where it cannot', () =>
    run(
      Effect.gen(function* () {
        const host = world({
          saved: ADA,
          answer: answering(
            plugin('code', 'a', { runner: 'docker' }),
            plugin('notes', 'b'),
          ),
          published: {
            'code@a': { runs: ['process'] },
            'notes@b': { runs: ['docker'] },
          },
        });
        const { now } = yield* start(host);
        yield* eventually(() => expect(host.running()).toEqual(['notes@b']));
        expect(host.events).toContain('start notes@b on docker');
        yield* eventually(() =>
          expect(now().model.plugins['code']?.status).toEqual({
            _tag: 'Failed',
            why: 'code cannot run in Docker',
          }),
        );
      }),
    ));

  it('is Failed with the reason its Plugin Server gives, keeping its last lines', () =>
    run(
      Effect.gen(function* () {
        const host = world({
          saved: ADA,
          answer: code,
          startFails: () => true,
        });
        const { now } = yield* start(host);
        yield* eventually(() =>
          expect(childrenOf(now())[0]?.state).toMatchObject({
            _tag: 'Failed',
            why: 'code would not start',
            log: ['boom'],
          }),
        );
        yield* eventually(() => expect(host.running()).toEqual([]));
      }),
    ));

  it('is Failed, never started, when its Runner cannot run here', () =>
    run(
      Effect.gen(function* () {
        const host = world({
          saved: ADA,
          dockerDown: true,
          answer: answering(plugin('code', 'a', { runner: 'docker' })),
        });
        const { now } = yield* start(host);
        yield* eventually(() =>
          expect(now().model.plugins['code']?.status).toEqual({
            _tag: 'Failed',
            why: 'Docker is not available',
          }),
        );
        expect(host.events.some((event) => event.startsWith('start'))).toBe(
          false,
        );
      }),
    ));

  it('is Failed, never started, when its Release needs a newer CLI', () =>
    run(
      Effect.gen(function* () {
        const host = world({
          saved: ADA,
          answer: code,
          published: { 'code@a': { hostApi: HOST_API_GENERATION + 1 } },
        });
        const { now } = yield* start(host);
        yield* eventually(() =>
          expect(childrenOf(now())[0]?.state).toMatchObject({
            _tag: 'Failed',
            why: 'a was built for a newer CLI: update the CLI with `npm i -g @kestack/connect@latest`',
          }),
        );
        expect(host.events.some((event) => event.startsWith('start'))).toBe(
          false,
        );
      }),
    ));

  it('is Failed, never started, when an older kit built its Release', () =>
    run(
      Effect.gen(function* () {
        const host = world({
          saved: ADA,
          answer: code,
          published: { 'code@a': { hostApi: null } },
        });
        const { now } = yield* start(host);
        yield* eventually(() =>
          expect(childrenOf(now())[0]?.state).toMatchObject({
            _tag: 'Failed',
            why: 'a was built with an older kit: rebuild it with the current kit',
          }),
        );
        expect(host.events.some((event) => event.startsWith('start'))).toBe(
          false,
        );
      }),
    ));

  it('is Failed, never started, when no Release of it can be had', () =>
    run(
      Effect.gen(function* () {
        const host = world({
          saved: ADA,
          answer: code,
          noRelease: () => true,
        });
        const { now } = yield* start(host);
        yield* eventually(() =>
          expect(now().model.plugins['code']?.status).toEqual({
            _tag: 'Failed',
            why: 'code has no Release yet',
          }),
        );
        expect(childrenOf(now())).toEqual([]);
      }),
    ));

  it('is Failed when it does not say it is ready within a minute', () =>
    timed(
      Effect.gen(function* () {
        const host = world({ saved: ADA, answer: code });
        const { now } = yield* start(host, {
          heartbeatEvery: 60 * 60_000,
          tunnel: { reachEvery: 60 * 60_000 },
        });
        yield* passUntil(() => host.host() !== null);
        const told = host.host()!;
        const silent = told.setStatus;
        Object.assign(told, { setStatus: () => Effect.void });
        yield* passUntil(() => childrenOf(now())[0]?.state._tag === 'Starting');
        Object.assign(told, { setStatus: silent });
        yield* TestClock.adjust('59 seconds');
        expect(childrenOf(now())[0]?.state._tag).toBe('Starting');
        yield* passUntil(() => childrenOf(now())[0]?.state._tag === 'Failed');
        expect(childrenOf(now())[0]?.state).toMatchObject({
          why: 'not ready within 1 minute',
        });
      }),
    ));
});

describe('the Host API', () => {
  it('keeps a warning set while starting once it is Ready', () =>
    timed(
      Effect.gen(function* () {
        const host = world({ saved: ADA, answer: code });
        const { now } = yield* start(host);
        yield* passUntil(() => host.host() !== null);
        const told = host.host()!;
        const say = told.setStatus;
        Object.assign(told, { setStatus: () => Effect.void });
        yield* passUntil(() => childrenOf(now())[0]?.state._tag === 'Starting');
        const token = host.token('code@a')!;
        yield* say(token, {
          _tag: 'Line',
          text: 'GitHub token missing: read-only',
          kind: 'warning',
        });
        yield* say(token, { _tag: 'Ready' });
        yield* eventually(() =>
          expect(childrenOf(now())[0]?.state).toMatchObject({
            _tag: 'Ready',
            line: 'GitHub token missing: read-only',
            kind: 'warning',
          }),
        );
      }),
    ));

  it('shows a line the Plugin sets once it is Ready, with its kind', () =>
    run(
      Effect.gen(function* () {
        const host = world({ saved: ADA, answer: code });
        const { now } = yield* start(host);
        yield* eventually(() =>
          expect(childrenOf(now())[0]?.state._tag).toBe('Ready'),
        );
        const token = host.token('code@a')!;
        yield* host.host()!.setStatus(token, {
          _tag: 'Line',
          text: 'GitHub is down',
          kind: 'warning',
        });
        yield* eventually(() =>
          expect(childrenOf(now())[0]?.state).toMatchObject({
            _tag: 'Ready',
            line: 'GitHub is down',
            kind: 'warning',
          }),
        );
      }),
    ));

  it('answers on one port, and starts no Plugin before it does', () =>
    run(
      Effect.gen(function* () {
        const host = world({ saved: ADA, answer: code });
        const { now } = yield* start(host);
        yield* eventually(() => expect(host.running()).toEqual(['code@a']));
        expect(pluginsOf(now()).model.hostPort).toBe(4343);
      }),
    ));

  it('refuses a token no running Plugin holds, as one from before a restart', () =>
    run(
      Effect.gen(function* () {
        const host = world({ saved: ADA, answer: code });
        const { now } = yield* start(host);
        yield* eventually(() =>
          expect(childrenOf(now())[0]?.state._tag).toBe('Ready'),
        );
        const old = host.token('code@a')!;
        const refused = yield* Effect.flip(
          host.host()!.setStatus('not-a-token', { _tag: 'Ready' }),
        );
        expect(refused._tag).toBe('UnknownToken');
        yield* host.computer().answers!.restart({ plugin: 'code' });
        yield* eventually(() => expect(host.token('code@a')).not.toBe(old));
        const stale = yield* Effect.flip(
          host.host()!.setStatus(old, { _tag: 'Failed', why: 'stale' }),
        );
        expect(stale._tag).toBe('UnknownToken');
      }),
    ));

  it('answers the Host API again after it could not, waiting longer each time', () =>
    run(
      Effect.gen(function* () {
        const host = world({ saved: ADA, answer: code, hostFails: 2 });
        yield* start(host);
        yield* eventually(() => expect(host.host()).not.toBeNull());
        expect(host.hostTries()).toBe(3);
        expect(
          host.warnings.filter((line) => line.includes('still in use')),
        ).toHaveLength(2);
        yield* eventually(() => expect(host.running()).toEqual(['code@a']));
      }),
    ));
});

describe('the Computer API', () => {
  it('answers on its own socket while signed in', () =>
    run(
      Effect.gen(function* () {
        const host = world({ saved: ADA });
        yield* start(host);
        yield* eventually(() =>
          expect(host.computer().socket).toBe('/run/k/computer.sock'),
        );
        expect(host.server()?.computer()).toBe('connection-1');
      }),
    ));

  it('sends a Report at once when asked', () =>
    run(
      Effect.gen(function* () {
        const host = world({ saved: ADA });
        yield* start(host, { heartbeatEvery: 60_000 });
        yield* eventually(() =>
          expect(host.reports.some((report) => report.url !== null)).toBe(true),
        );
        const before = host.reports.length;
        yield* host.computer().answers!.reportNow;
        yield* eventually(() =>
          expect(host.reports.length).toBeGreaterThan(before),
        );
      }),
    ));

  it('streams every Plugin’s Status, the current one first', () =>
    run(
      Effect.gen(function* () {
        const host = world({ saved: ADA, answer: code });
        yield* start(host);
        yield* eventually(() => expect(host.running()).toEqual(['code@a']));
        yield* eventually(() => expect(host.computer().answers).not.toBeNull());
        const first = yield* host
          .computer()
          .answers!.statuses.pipe(Stream.runHead);
        expect(Option.getOrThrow(first)['code']).toBeDefined();
      }),
    ));

  it('names the log file of a listed Plugin, and refuses any other', () =>
    run(
      Effect.gen(function* () {
        const host = world({ saved: ADA, answer: code });
        yield* start(host);
        yield* eventually(() => expect(host.running()).toEqual(['code@a']));
        const answers = host.computer().answers!;
        expect(yield* answers.logFile({ plugin: 'code' })).toBe(
          '/share/kestack/connect/main/plugins/code/plugin.log',
        );
        const refused = yield* Effect.flip(
          answers.logFile({ plugin: 'notes' }),
        );
        expect(refused).toMatchObject({
          _tag: 'NoSuchPlugin',
          plugin: 'notes',
        });
      }),
    ));

  it('restarts a Failed Plugin as a fresh one', () =>
    run(
      Effect.gen(function* () {
        const host = world({
          saved: ADA,
          answer: code,
          startFails: () => true,
        });
        const { now } = yield* start(host);
        yield* eventually(() =>
          expect(childrenOf(now())[0]?.state._tag).toBe('Failed'),
        );
        host.state.startFails = () => false;
        yield* host.computer().answers!.restart({ plugin: 'code' });
        yield* eventually(() =>
          expect(childrenOf(now()).map((each) => each.state._tag)).toEqual([
            'Ready',
          ]),
        );
        expect(
          host.events.filter((event) => event.startsWith('start code@')),
        ).toHaveLength(2);
        expect(pluginsOf(now()).model.restarts).toEqual({ code: 1 });
        const refused = yield* Effect.flip(
          host.computer().answers!.restart({ plugin: 'notes' }),
        );
        expect(refused._tag).toBe('NoSuchPlugin');
      }),
    ));
});

const todos = (version: string, credential = 'c1') =>
  answering(plugin('todos', version, { credential }));

const tablesOf = {
  'todos@1': { tables: 'todos-1', title: 'To-dos' },
  'todos@2': { tables: 'todos-2', title: 'To-dos' },
};

const reportedTodos = (host: ReturnType<typeof world>) =>
  host.reports.at(-1)?.plugins['todos'];

describe('Releases and the data a Plugin keeps', () => {
  it('reports each Plugin’s Release, title and Status, and the Computer’s kind', () =>
    run(
      Effect.gen(function* () {
        const host = world({
          saved: ADA,
          answer: todos('1'),
          published: tablesOf,
        });
        yield* start(host);
        yield* eventually(() =>
          expect(reportedTodos(host)).toEqual({
            version: '1',
            title: 'To-dos',
            status: { _tag: 'Ready' },
            update: null,
          }),
        );
        expect(host.reports.at(-1)?.kind).toBe('mac');
      }),
    ));

  it('keeps the Release it runs when a newer one cannot read its stored data, and says why', () =>
    run(
      Effect.gen(function* () {
        const host = world({
          saved: ADA,
          answer: todos('1'),
          published: tablesOf,
        });
        yield* start(host);
        yield* eventually(() => expect(host.running()).toEqual(['todos@1']));
        host.state.answer = todos('2');
        yield* eventually(() =>
          expect(reportedTodos(host)?.update).toMatch(
            /^2 not taken: it can't read the data todos keeps here \(.+\); run ke-connect update todos --force/,
          ),
        );
        expect(reportedTodos(host)?.version).toBe('1');
        expect(host.running()).toEqual(['todos@1']);
        expect(host.ran('todos')).toMatchObject({ last: '1', aside: 0 });
      }),
    ));

  it('takes a newer Release whose tables still read the stored data', () =>
    run(
      Effect.gen(function* () {
        const host = world({
          saved: ADA,
          answer: todos('1'),
          published: {
            'todos@1': { tables: 'todos-1' },
            'todos@2': { tables: 'todos-1' },
          },
        });
        yield* start(host);
        yield* eventually(() => expect(host.running()).toEqual(['todos@1']));
        host.state.answer = todos('2');
        yield* eventually(() => expect(host.running()).toEqual(['todos@2']));
        expect(reportedTodos(host)?.update ?? null).toBeNull();
      }),
    ));

  it('keeps every force asked at once, and the one the store held before it ran', () =>
    run(
      Effect.gen(function* () {
        const host = world({
          saved: ADA,
          answer: todos('1'),
          forced: ['echo'],
        });
        yield* start(host);
        yield* eventually(() => expect(host.running()).toEqual(['todos@1']));
        yield* Effect.all(
          [host.force('notes'), host.force('code'), host.force('notes')],
          { concurrency: 'unbounded' },
        );
        expect([...host.forced()].sort()).toEqual(['code', 'echo', 'notes']);
      }),
    ));

  it('keeps the forced list it could not read at startup when it forces another', () =>
    timed(
      Effect.gen(function* () {
        const host = world({
          saved: ADA,
          answer: todos('1'),
          forced: ['echo'],
          forcedUnreadable: true,
        });
        const cli = yield* start(host);
        yield* passUntil(
          () =>
            cli.now()._tag === 'SignedIn' &&
            pluginsOf(cli.now())._tag === 'Running',
        );
        const forcing = yield* Effect.forkChild(host.force('notes'));
        yield* passUntil(() => host.forced().includes('notes'));
        yield* Fiber.join(forcing);
        expect([...host.forced()].sort()).toEqual(['echo', 'notes']);
      }),
    ));

  it('takes a forced Release fresh: the old database is set aside, never deleted, and the force is used up', () =>
    timed(
      Effect.gen(function* () {
        const host = world({
          saved: ADA,
          answer: todos('1'),
          published: tablesOf,
        });
        yield* start(host, {
          heartbeatEvery: 60 * 60_000,
          tunnel: { reachEvery: 60 * 60_000 },
        });
        yield* passUntil(() => host.running().includes('todos@1'));
        host.state.answer = todos('2');
        yield* Effect.flatMap(
          Effect.sync(() => host.computer().answers),
          (answers) => (answers === null ? Effect.void : answers.reportNow),
        );
        yield* passUntil(() => typeof reportedTodos(host)?.update === 'string');
        yield* host.force('todos');
        yield* TestClock.adjust('15 seconds');
        yield* passUntil(() => host.running().includes('todos@2'));
        expect(host.running()).toEqual(['todos@2']);
        expect(host.begun().at(-1)).toMatchObject({
          version: '2',
          fresh: true,
        });
        expect(host.ran('todos')).toMatchObject({ last: '2', aside: 1 });
        expect(host.forced()).toEqual([]);
        expect(
          host.warnings.some((line) =>
            line.includes('its database is set aside as plugin.1.db'),
          ),
        ).toBe(true);
      }),
    ));

  it('gives a running Plugin the newest Credential on each answer, without restarting it', () =>
    run(
      Effect.gen(function* () {
        const host = world({
          saved: ADA,
          answer: todos('1', 'c1'),
          published: tablesOf,
        });
        yield* start(host);
        yield* eventually(() => expect(host.token('todos@1')).not.toBeNull());
        expect(host.credential('todos@1')).toBe('c1');
        const token = host.token('todos@1')!;
        expect(yield* host.host()!.credential(token)).toBe('c1');
        host.state.answer = todos('1', 'c2');
        yield* eventually(() =>
          expect(Effect.runSync(host.host()!.credential(token))).toBe('c2'),
        );
        expect(
          host.events.filter((event) => event.startsWith('start todos@')),
        ).toHaveLength(1);
        const refused = yield* Effect.flip(host.host()!.credential('nope'));
        expect(refused._tag).toBe('UnknownToken');
      }),
    ));
});

describe('stopping', () => {
  it('stops when asked on the control socket, letting go of everything', () =>
    run(
      Effect.gen(function* () {
        const host = world({ saved: ADA, answer: code });
        const { stopped } = yield* start(host);
        yield* eventually(() => expect(host.running()).toEqual(['code@a']));
        const answers = host.answers()!;
        const status = yield* answers.status;
        expect(status).toMatchObject({ name: 'main', id: 'connection-1' });
        yield* answers.stop;
        expect(yield* stopped).toEqual({ _tag: 'Requested' });
        yield* eventually(() => expect(host.running()).toEqual([]));
        expect(host.events).toContain('unlisten');
      }),
    ));
});

describe('the Computer API Statuses', () => {
  it('tells the Status of each listed Plugin', () =>
    run(
      Effect.gen(function* () {
        const host = world({
          saved: ADA,
          answer: answering(plugin('notes', 'c')),
        });
        yield* start(host);
        yield* eventually(() => expect(host.running()).toEqual(['notes@c']));
        const statuses = yield* host
          .computer()
          .answers!.statuses.pipe(Stream.runHead);
        expect(Option.getOrThrow(statuses)['notes']).toEqual(
          expect.objectContaining({ _tag: expect.any(String) }),
        );
      }),
    ));
});
