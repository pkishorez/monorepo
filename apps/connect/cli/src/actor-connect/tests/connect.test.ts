import { Effect, Option, Stream } from 'effect';
import { TestClock } from 'effect/testing';
import { describe, expect, it } from 'vitest';
import {
  type ListedComputer,
  ONLINE_WITHIN,
} from '../../server/rpc/heartbeat/contract/index.js';
import type { Directory } from '@kestack/connect-plugin/host';
import { SignInFailed } from '../../services/sign-in/contract/index.js';
import { directoryOf } from '../children/actor-plugins/logic/shared/index.js';
import {
  ADA,
  answering,
  eventually,
  hash,
  instance,
  local,
  start,
  world,
} from './fixtures/world.js';

const run = <A, E>(effect: Effect.Effect<A, E, import('effect').Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

const timed = <A, E>(
  effect: Effect.Effect<A, E, import('effect').Scope.Scope>,
) =>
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

const instancesOf = (root: Root) =>
  root._tag === 'SignedIn'
    ? Object.values(root.children.plugins.children.instances)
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

  it('runs the Instances Connect Cloud lists, and nothing before it answers', () =>
    run(
      Effect.gen(function* () {
        const host = world({
          saved: ADA,
          answer: answering(instance('code', 'a')),
        });
        yield* start(host);
        yield* eventually(() =>
          expect(host.running()).toEqual(['code/default@a']),
        );
        expect(
          host.events.indexOf('start code/default@a on process'),
        ).toBeGreaterThan(host.events.indexOf('listen'));
      }),
    ));

  it('runs two Instances of one Plugin side by side, each on its Runner', () =>
    run(
      Effect.gen(function* () {
        const host = world({
          saved: ADA,
          answer: answering(
            instance('code', 'a'),
            instance('code', 'a', { name: 'work', runner: 'docker' }),
          ),
        });
        yield* start(host);
        yield* eventually(() =>
          expect(host.running()).toEqual(['code/default@a', 'code/work@a']),
        );
        expect(host.events).toContain('start code/work@a on docker');
      }),
    ));

  it('swaps an Instance for its new Release, stopping the old one first, and stops one no longer listed', () =>
    run(
      Effect.gen(function* () {
        const host = world({
          saved: ADA,
          answer: answering(instance('code', 'a'), instance('notes', 'e')),
        });
        yield* start(host);
        yield* eventually(() =>
          expect(host.running()).toEqual(['code/default@a', 'notes/default@e']),
        );
        host.state.answer = answering(instance('code', 'b'));
        yield* eventually(() =>
          expect(host.running()).toEqual(['code/default@b']),
        );
        expect(host.events.indexOf('stop code/default@a')).toBeLessThan(
          host.events.indexOf('start code/default@b on process'),
        );
        expect(host.events).toContain('stop notes/default@e');
      }),
    ));

  it('does not run a stopped Instance, and says it is Stopped', () =>
    run(
      Effect.gen(function* () {
        const host = world({
          saved: ADA,
          answer: answering(instance('code', 'a', { running: false })),
        });
        const { now } = yield* start(host);
        yield* eventually(() =>
          expect(instancesOf(now()).map((each) => each.state._tag)).toEqual([
            'Stopped',
          ]),
        );
        expect(now().model.statuses).toEqual({
          code: { default: { _tag: 'Stopped' } },
        });
        host.state.answer = answering(instance('code', 'a'));
        yield* eventually(() =>
          expect(host.running()).toEqual(['code/default@a']),
        );
      }),
    ));

  it('keeps everything running when a Report is not sent', () =>
    run(
      Effect.gen(function* () {
        const host = world({
          saved: ADA,
          answer: (count) =>
            count < 3
              ? answering(instance('code', 'a'))()
              : { _tag: 'Unsent', problem: 'offline' },
        });
        const { now } = yield* start(host);
        yield* eventually(() => expect(host.reports.length).toBeGreaterThan(6));
        expect(now().state._tag).toBe('SignedIn');
        expect(host.running()).toEqual(['code/default@a']);
      }),
    ));

  it('never runs an Instance whose name is no folder name, and says why once', () =>
    run(
      Effect.gen(function* () {
        const host = world({
          saved: ADA,
          answer: answering(
            instance('code', 'a'),
            instance('code', 'b', { name: '../escape' }),
          ),
        });
        const { now } = yield* start(host);
        yield* eventually(() =>
          expect(host.running()).toEqual(['code/default@a']),
        );
        expect(pluginsOf(now()).model.refused).toEqual({
          'code/../escape': 'its name, "../escape", is no folder name',
        });
        expect(now().model.statuses['code']?.['../escape']).toEqual({
          _tag: 'Failed',
          why: 'its name, "../escape", is no folder name',
        });
        const reported = host.reports.length;
        yield* eventually(() =>
          expect(host.reports.length).toBeGreaterThan(reported + 3),
        );
        expect(
          host.warnings.filter((line) =>
            line.startsWith('Instance code/../escape is not run'),
          ),
        ).toHaveLength(1);
      }),
    ));

  it('stops the Tunnel and every Instance when signed out, then signs in again', () =>
    run(
      Effect.gen(function* () {
        let signedOut = false;
        const host = world({
          saved: ADA,
          answer: () =>
            signedOut
              ? { _tag: 'SignedOut' }
              : answering(instance('code', 'a'))(),
        });
        const { now } = yield* start(host);
        yield* eventually(() =>
          expect(host.running()).toEqual(['code/default@a']),
        );
        signedOut = true;
        yield* eventually(() => expect(host.events).toContain('signInAgain'));
        expect(host.events).toContain('stop code/default@a');
        expect(host.events).toContain('unlisten');
        signedOut = false;
        yield* eventually(() =>
          expect(host.running()).toEqual(['code/default@a']),
        );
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

  it('stops as Outdated, with Connect Cloud’s line', () =>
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

  it('routes a call only to an Instance at its Release, with its port and token once it is prepared', () =>
    run(
      Effect.gen(function* () {
        const host = world({
          saved: ADA,
          answer: answering(instance('code', 'a')),
        });
        yield* start(host);
        yield* eventually(() =>
          expect(host.running()).toEqual(['code/default@a']),
        );
        const server = host.server()!;
        yield* eventually(() =>
          expect(server.route('code', 'default', hash('a'))).toEqual({
            port: 41000,
            token: host.token('code/default@a'),
          }),
        );
        expect(server.route('code', 'default', hash('b'))).toBeNull();
        expect(server.route('code', 'work', hash('a'))).toBeNull();
        expect(server.route('notes', 'default', hash('a'))).toBeNull();
      }),
    ));
});

const code = answering(instance('code', 'a'));

describe('an Instance', () => {
  it('goes from Preparing through Starting to Ready, and Connect keeps and reports its Status', () =>
    run(
      Effect.gen(function* () {
        const host = world({ saved: ADA, answer: code });
        const { now } = yield* start(host);
        yield* eventually(() =>
          expect(instancesOf(now()).map((each) => each.state._tag)).toEqual([
            'Ready',
          ]),
        );
        expect(now().model.statuses).toEqual({
          code: { default: { _tag: 'Ready' } },
        });
        yield* eventually(() =>
          expect(
            host.reports.some(
              (report) =>
                report.statuses['code']?.['default']?._tag === 'Ready',
            ),
          ).toBe(true),
        );
      }),
    ));

  it('stays Failed after it exits, and is never started again on its own', () =>
    run(
      Effect.gen(function* () {
        const host = world({ saved: ADA, answer: code });
        const { now } = yield* start(host);
        yield* eventually(() =>
          expect(instancesOf(now())[0]?.state._tag).toBe('Ready'),
        );
        yield* host.crash('code/default@a', 3);
        yield* eventually(() =>
          expect(instancesOf(now())[0]?.state).toMatchObject({
            _tag: 'Failed',
            why: 'exited with 3',
            log: ['crashed'],
          }),
        );
        expect(now().model.statuses['code']?.['default']).toEqual({
          _tag: 'Failed',
          why: 'exited with 3',
        });
        yield* Effect.sleep('200 millis');
        expect(
          host.events.filter((event) => event.startsWith('start code/')),
        ).toHaveLength(1);
        expect(host.events).toContain('stop code/default@a');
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
          expect(instancesOf(now())[0]?.state).toMatchObject({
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
          answer: answering(instance('code', 'a', { runner: 'docker' })),
        });
        const { now } = yield* start(host);
        yield* eventually(() =>
          expect(now().model.statuses['code']?.['default']).toEqual({
            _tag: 'Failed',
            why: 'Docker is not available',
          }),
        );
        expect(host.events.some((event) => event.startsWith('start'))).toBe(
          false,
        );
      }),
    ));

  it('is Failed, never started, when its Release needs a newer ke-connect', () =>
    run(
      Effect.gen(function* () {
        const host = world({
          saved: ADA,
          answer: answering(instance('code', 'a', { minConnect: '2.0.0' })),
        });
        const { now } = yield* start(host);
        yield* eventually(() =>
          expect(instancesOf(now())[0]?.state).toMatchObject({
            _tag: 'Failed',
            why: expect.stringMatching(
              /needs ke-connect 2\.0\.0 or newer, and this is 1\.0\.0: update ke-connect/,
            ),
          }),
        );
        expect(host.events.some((event) => event.startsWith('start'))).toBe(
          false,
        );
      }),
    ));

  it('is Failed, never started, when its Release cannot be had', () =>
    run(
      Effect.gen(function* () {
        const host = world({
          saved: ADA,
          answer: code,
          noRelease: () => true,
        });
        const { now } = yield* start(host);
        yield* eventually(() =>
          expect(instancesOf(now())[0]?.state).toMatchObject({
            _tag: 'Failed',
            why: 'code has no file; run the build',
          }),
        );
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
        yield* passUntil(
          () => instancesOf(now())[0]?.state._tag === 'Starting',
        );
        Object.assign(told, { setStatus: silent });
        yield* TestClock.adjust('59 seconds');
        expect(instancesOf(now())[0]?.state._tag).toBe('Starting');
        yield* passUntil(() => instancesOf(now())[0]?.state._tag === 'Failed');
        expect(instancesOf(now())[0]?.state).toMatchObject({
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
        yield* passUntil(
          () => instancesOf(now())[0]?.state._tag === 'Starting',
        );
        const token = host.token('code/default@a')!;
        yield* say(token, {
          _tag: 'Line',
          text: 'GitHub token missing: read-only',
          kind: 'warning',
        });
        yield* say(token, { _tag: 'Ready' });
        yield* eventually(() =>
          expect(instancesOf(now())[0]?.state).toMatchObject({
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
          expect(instancesOf(now())[0]?.state._tag).toBe('Ready'),
        );
        const token = host.token('code/default@a')!;
        yield* host.host()!.setStatus(token, {
          _tag: 'Line',
          text: 'GitHub is down',
          kind: 'warning',
        });
        yield* eventually(() =>
          expect(instancesOf(now())[0]?.state).toMatchObject({
            _tag: 'Ready',
            line: 'GitHub is down',
            kind: 'warning',
          }),
        );
      }),
    ));

  it('answers on one port, and starts no Instance before it does', () =>
    run(
      Effect.gen(function* () {
        const host = world({ saved: ADA, answer: code });
        const { now } = yield* start(host);
        yield* eventually(() =>
          expect(host.running()).toEqual(['code/default@a']),
        );
        expect(pluginsOf(now()).model.hostPort).toBe(4343);
      }),
    ));

  it('refuses a token no running Instance holds, as one from before a restart', () =>
    run(
      Effect.gen(function* () {
        const host = world({ saved: ADA, answer: code });
        const { now } = yield* start(host);
        yield* eventually(() =>
          expect(instancesOf(now())[0]?.state._tag).toBe('Ready'),
        );
        const old = host.token('code/default@a')!;
        const refused = yield* Effect.flip(
          host.host()!.setStatus('not-a-token', { _tag: 'Ready' }),
        );
        expect(refused._tag).toBe('UnknownToken');
        yield* host.computer().answers!.restart({
          plugin: 'code',
          name: 'default',
        });
        yield* eventually(() =>
          expect(host.token('code/default@a')).not.toBe(old),
        );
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
        yield* eventually(() =>
          expect(host.running()).toEqual(['code/default@a']),
        );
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
        expect(host.server()?.computer()).toBe('/run/k/computer.sock');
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

  it('streams every Instance’s Status, the current one first', () =>
    run(
      Effect.gen(function* () {
        const host = world({ saved: ADA, answer: code });
        yield* start(host);
        yield* eventually(() =>
          expect(host.running()).toEqual(['code/default@a']),
        );
        yield* eventually(() => expect(host.computer().answers).not.toBeNull());
        const first = yield* host
          .computer()
          .answers!.statuses.pipe(Stream.runHead);
        expect(Option.getOrThrow(first)['code']?.['default']).toBeDefined();
      }),
    ));

  it('names the log file of a listed Instance, and refuses any other', () =>
    run(
      Effect.gen(function* () {
        const host = world({ saved: ADA, answer: code });
        yield* start(host);
        yield* eventually(() =>
          expect(host.running()).toEqual(['code/default@a']),
        );
        const answers = host.computer().answers!;
        expect(
          yield* answers.logFile({ plugin: 'code', name: 'default' }),
        ).toBe('/share/kestack/connect/main/plugins/code/default/plugin.log');
        const refused = yield* Effect.flip(
          answers.logFile({ plugin: 'code', name: 'work' }),
        );
        expect(refused).toMatchObject({
          _tag: 'NoSuchInstance',
          plugin: 'code',
          name: 'work',
        });
      }),
    ));

  it('restarts a Failed Instance as a fresh one', () =>
    run(
      Effect.gen(function* () {
        const host = world({ saved: ADA, answer: code });
        const { now } = yield* start(host);
        yield* eventually(() =>
          expect(instancesOf(now())[0]?.state._tag).toBe('Ready'),
        );
        yield* host.crash('code/default@a');
        yield* eventually(() =>
          expect(instancesOf(now())[0]?.state._tag).toBe('Failed'),
        );
        yield* host
          .computer()
          .answers!.restart({ plugin: 'code', name: 'default' });
        yield* eventually(() =>
          expect(instancesOf(now()).map((each) => each.state._tag)).toEqual([
            'Ready',
          ]),
        );
        expect(
          host.events.filter((event) => event.startsWith('start code/')),
        ).toHaveLength(2);
        expect(pluginsOf(now()).model.restarts).toEqual({ 'code/default': 1 });
        const refused = yield* Effect.flip(
          host
            .computer()
            .answers!.restart({ plugin: 'notes', name: 'default' }),
        );
        expect(refused._tag).toBe('NoSuchInstance');
      }),
    ));
});

const listed = (
  id: string,
  name: string,
  key: string,
  instances: ListedComputer['instances'] = [],
): ListedComputer => ({
  id,
  name,
  url: `https://${id}.test`,
  key,
  lastSeen: 1,
  reachable: true,
  instances,
});

const listing = (studioKey: () => string) => (count: number) =>
  ({
    _tag: 'Answered',
    instances: [instance('code', 'a')],
    computers: [
      { ...listed('studio', 'Ada-Studio', studioKey()), lastSeen: count },
      listed('connection-1', 'Ada-MacBook', 'stale', [
        {
          plugin: 'code',
          name: 'default',
          hash: hash('a'),
          about: 'Writes code.',
          mcp: true,
          status: null,
        },
      ]),
    ],
  }) as const;

const directories = (host: ReturnType<typeof world>) =>
  Effect.gen(function* () {
    yield* eventually(() =>
      expect(host.token('code/default@a')).not.toBeNull(),
    );
    const sent: Array<Directory> = [];
    yield* host
      .host()!
      .directory(host.token('code/default@a')!)
      .pipe(
        Stream.runForEach((directory) =>
          Effect.sync(() => void sent.push(directory)),
        ),
        Effect.forkScoped,
      );
    return sent;
  });

describe('the Directory', () => {
  it('keeps the Computers each Answer lists, and follows a new Key', () =>
    run(
      Effect.gen(function* () {
        let studioKey = 's1';
        const host = world({ saved: ADA, answer: listing(() => studioKey) });
        const { now } = yield* start(host);
        yield* eventually(() =>
          expect(now().model.computers.map((each) => each.id)).toEqual([
            'studio',
            'connection-1',
          ]),
        );
        studioKey = 's2';
        yield* eventually(() =>
          expect(now().model.computers[0]?.key).toBe('s2'),
        );
      }),
    ));

  it('gives an Instance every Computer, this one first with its live Address and Statuses, as they change', () =>
    run(
      Effect.gen(function* () {
        let studioKey = 's1';
        const host = world({ saved: ADA, answer: listing(() => studioKey) });
        yield* start(host);
        const sent = yield* directories(host);
        const computers = () => sent.at(-1)?.computers ?? [];
        yield* eventually(() =>
          expect(computers()[0]).toMatchObject({
            id: 'connection-1',
            isSelf: true,
            url: 'https://t1.trycloudflare.com',
            key: host.reports.at(-1)?.key,
            instances: [
              {
                plugin: 'code',
                name: 'default',
                status: { _tag: 'Ready' },
                rpcUrl: `https://t1.trycloudflare.com/plugins/code/default/${hash('a')}/rpc`,
              },
            ],
          }),
        );
        expect(computers()[1]).toMatchObject({
          id: 'studio',
          isSelf: false,
          key: 's1',
        });
        studioKey = 's2';
        yield* eventually(() => expect(computers()[1]?.key).toBe('s2'));
      }),
    ));

  it('sends no new Directory when only lastSeen changes, and the latest one when more does', () =>
    run(
      Effect.gen(function* () {
        let studioKey = 's1';
        const host = world({ saved: ADA, answer: listing(() => studioKey) });
        yield* start(host);
        const sent = yield* directories(host);
        yield* eventually(() =>
          expect(sent.at(-1)?.computers[0]?.instances[0]?.status).toEqual({
            _tag: 'Ready',
          }),
        );
        const settled = sent.length;
        const reported = host.reports.length;
        yield* eventually(() =>
          expect(host.reports.length).toBeGreaterThan(reported + 5),
        );
        expect(sent).toHaveLength(settled);
        studioKey = 's2';
        yield* eventually(() =>
          expect(sent.at(-1)?.computers[1]?.key).toBe('s2'),
        );
        expect(sent.at(-1)?.computers[1]?.lastSeen).toBeGreaterThan(
          reported + 5,
        );
      }),
    ));

  it('marks every other Computer unreachable once Connect Cloud has not answered for the online window', () =>
    timed(
      Effect.gen(function* () {
        let answering = true;
        const answer = listing(() => 's1');
        const host = world({
          saved: ADA,
          answer: (count) =>
            answering ? answer(count) : { _tag: 'Unsent', problem: 'offline' },
        });
        const { now } = yield* start(host);
        yield* passUntil(() => host.host() !== null);
        const studio = () =>
          directoryOf(now().model, 'connection-1').computers.find(
            (each) => each.id === 'studio',
          );
        yield* passUntil(() => studio()?.reachable === true);
        answering = false;
        const silentFrom = host.reports.length;
        yield* passUntil(() => host.reports.length > silentFrom);
        yield* TestClock.adjust(ONLINE_WITHIN - 1_000);
        expect(studio()?.reachable).toBe(true);
        yield* passUntil(() => studio()?.reachable === false);
        answering = true;
        yield* passUntil(() => studio()?.reachable === true);
      }),
    ));
});

describe('stopping', () => {
  it('stops when asked on the control socket, letting go of everything', () =>
    run(
      Effect.gen(function* () {
        const host = world({ saved: ADA, answer: code });
        const { stopped } = yield* start(host);
        yield* eventually(() =>
          expect(host.running()).toEqual(['code/default@a']),
        );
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

describe('local Plugins', () => {
  const notes = local('notes', 'c');
  const pages = { [hash('c')]: '<h1>Notes</h1>' };

  it('runs each one in its registry beside the Instances Connect Cloud lists, and reports it with its Status', () =>
    run(
      Effect.gen(function* () {
        const host = world({
          saved: ADA,
          answer: answering(instance('code', 'a')),
          locals: [notes],
        });
        const { now } = yield* start(host);
        yield* eventually(() =>
          expect(host.running()).toEqual(['code/default@a', 'notes/default@c']),
        );
        expect(pluginsOf(now()).model.instances['notes/default']).toMatchObject(
          {
            runner: 'process',
            running: true,
            release: {
              hash: hash('c'),
              url: 'file:///share/kestack/connect/main/registry',
            },
          },
        );
        const before = host.reports.length;
        yield* host.computer().answers!.reportNow;
        yield* eventually(() =>
          expect(host.reports.length).toBeGreaterThan(before),
        );
        yield* eventually(() =>
          expect(host.reports.at(-1)?.locals).toEqual([
            {
              name: 'notes',
              title: 'notes',
              about: 'notes, kept here',
              hash: hash('c'),
              uses: [],
              files: {},
            },
          ]),
        );
        expect(host.reports.at(-1)?.statuses['code']).toBeDefined();
        expect(host.reports.at(-1)?.statuses['notes']).toBeDefined();
      }),
    ));

  it('reports a Local Plugin with its title, what it uses and its files, and none named as an official Plugin', () =>
    run(
      Effect.gen(function* () {
        const board = {
          ...local('board', 'd'),
          title: 'Board',
          uses: ['todos'],
          files: { 'ui.mjs': hash('e') },
        };
        const host = world({
          saved: ADA,
          answer: answering(instance('code', 'a')),
          locals: [local('code', 'b'), board],
        });
        yield* start(host);
        yield* eventually(() =>
          expect(host.reports.at(-1)?.locals).toEqual([
            {
              name: 'board',
              title: 'Board',
              about: 'board, kept here',
              hash: hash('d'),
              uses: ['todos'],
              files: { 'ui.mjs': hash('e') },
            },
          ]),
        );
      }),
    ));

  it('tells the Tunnel what each Plugin uses, and which Package is a Local Plugin’s own', () =>
    run(
      Effect.gen(function* () {
        const board = { ...local('board', 'd'), uses: ['todos'] };
        const host = world({
          saved: ADA,
          answer: answering(instance('bot', 'a'), instance('todos', 'b')),
          locals: [board],
          uses: { bot: '*' },
        });
        yield* start(host);
        yield* eventually(() =>
          expect(host.running()).toEqual([
            'board/default@d',
            'bot/default@a',
            'todos/default@b',
          ]),
        );
        yield* eventually(() =>
          expect(host.server()!.caller('bot')).toEqual({
            uses: '*',
            package: null,
          }),
        );
        expect(host.server()!.caller('board')).toEqual({
          uses: ['todos'],
          package: hash('d'),
        });
        expect(host.server()!.caller('todos')).toEqual({
          uses: [],
          package: null,
        });
        expect(host.server()!.caller('nobody')).toEqual({
          uses: [],
          package: null,
        });
      }),
    ));

  it('starts one again at its new hash, and stops one removed', () =>
    run(
      Effect.gen(function* () {
        const host = world({ saved: ADA, locals: [notes] });
        yield* start(host);
        yield* eventually(() =>
          expect(host.running()).toEqual(['notes/default@c']),
        );
        yield* host.setLocals([local('notes', 'e')]);
        yield* eventually(() =>
          expect(host.running()).toEqual(['notes/default@e']),
        );
        yield* host.computer().answers!.removePlugin('notes');
        yield* eventually(() => expect(host.running()).toEqual([]));
        const missing = yield* Effect.flip(
          host.computer().answers!.removePlugin('notes'),
        );
        expect(missing._tag).toBe('PluginNotRemoved');
      }),
    ));

  it('runs none named as an official Plugin, and reserves every official name', () =>
    run(
      Effect.gen(function* () {
        const host = world({
          saved: ADA,
          answer: answering(instance('code', 'a')),
          locals: [local('code', 'b'), notes],
        });
        yield* start(host);
        yield* eventually(() =>
          expect(host.running()).toEqual(['code/default@a', 'notes/default@c']),
        );
        yield* eventually(() => expect(host.reserved()).toEqual(['code']));
      }),
    ));

  it('keeps saying why an Instance is not run when one appears', () =>
    run(
      Effect.gen(function* () {
        const host = world({
          saved: ADA,
          answer: answering(instance('code', 'b', { name: '../escape' })),
        });
        const { now } = yield* start(host);
        yield* eventually(() =>
          expect(pluginsOf(now()).model.refused).toHaveProperty([
            'code/../escape',
          ]),
        );
        yield* host.setLocals([notes]);
        yield* eventually(() =>
          expect(host.running()).toEqual(['notes/default@c']),
        );
        expect(pluginsOf(now()).model.refused).toHaveProperty([
          'code/../escape',
        ]);
        expect(now().model.statuses['code']?.['../escape']?._tag).toBe(
          'Failed',
        );
      }),
    ));

  it('tells its Status on the Computer API, and serves its page from its registry', () =>
    run(
      Effect.gen(function* () {
        const host = world({ saved: ADA, locals: [notes], pages });
        yield* start(host);
        yield* eventually(() =>
          expect(host.running()).toEqual(['notes/default@c']),
        );
        const answers = host.computer().answers!;
        const statuses = yield* answers.statuses.pipe(Stream.runHead);
        expect(Option.getOrThrow(statuses)['notes']?.['default']).toEqual(
          expect.objectContaining({ _tag: expect.any(String) }),
        );
        expect(
          Option.getOrThrow(yield* answers.registry.list.pipe(Stream.runHead)),
        ).toEqual([
          expect.objectContaining({ name: 'notes', hash: hash('c') }),
        ]);
        const page = yield* answers.registry.file(hash('c'), 'ui.html');
        expect(
          page?.body instanceof Uint8Array
            ? new TextDecoder().decode(page.body)
            : null,
        ).toBe('<h1>Notes</h1>');
        const refused = yield* Effect.flip(
          answers.addPlugin({ path: '/nowhere' }),
        );
        expect(refused).toMatchObject({
          _tag: 'PluginNotAdded',
          why: 'it has no plugin.json',
        });
      }),
    ));
});
