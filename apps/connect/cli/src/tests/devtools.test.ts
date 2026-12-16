import { createServer } from 'node:http';
import { createServer as createNetServer, type AddressInfo } from 'node:net';
import { Effect, Layer, Schedule, Stream } from 'effect';
import { McpProtocol, McpServer } from 'effect/ai';
import { HttpRouter } from 'effect/http';
import { NodeHttpServer } from '@effect/platform-node';
import {
  KabukiSession,
  dialSessions,
  kabukiRoutes,
  remote,
} from '@kestack/devtools-kabuki/devtools';
import type { Node } from '@kestack/devtools-kabuki/devtools';
import { describe, expect, it } from 'vitest';
import { Cli } from '../actor-cli/index.js';
import { attach, headless } from '../devtools/index.js';
import { devInput, makeWorld } from '../fake.js';

const SESSION = 'ke-connect-fakes';

const freePort = () =>
  new Promise<number>((resolve) => {
    const probe = createNetServer();
    probe.listen(0, '127.0.0.1', () => {
      const { port } = probe.address() as AddressInfo;
      probe.close(() => resolve(port));
    });
  });

const devtoolsAt = (port: number) =>
  Layer.build(
    HttpRouter.serve(
      kabukiRoutes({ origins: [] }).pipe(
        Layer.provide(
          McpServer.layerHttp({
            name: 'devtools',
            version: '0.0.0',
            path: '/mcp',
            protocols: [McpProtocol.v2025_06_18],
          }),
        ),
      ),
      {
        disableLogger: true,
        disableListenLog: true,
      },
    ).pipe(
      Layer.provide(
        NodeHttpServer.layer(createServer, {
          host: '127.0.0.1',
          port,
          disablePreemptiveShutdown: true,
        }),
      ),
    ),
  );

const flat = (node: Node): ReadonlyArray<Node> => [
  node,
  ...node.children.flatMap(flat),
];

const tree = (node: Node): Record<string, string> =>
  Object.fromEntries(
    flat(node).map((each) => [
      each.actor === 'Plugin' ? `Plugin ${each.key}` : each.actor,
      each.state,
    ]),
  );

const short = (plugin: string, patch: number, restarts = 0) =>
  `${plugin}@0.0.${patch}#${restarts}`;

const connected = (origin: string) =>
  Effect.gen(function* () {
    const sessions = yield* dialSessions(origin);
    return yield* sessions.list().pipe(
      Effect.repeat({
        until: (list) => list.some((each) => each.name === SESSION),
        schedule: Schedule.spaced('20 millis'),
      }),
    );
  });

const drive = Effect.gen(function* () {
  const session = yield* KabukiSession;
  const treeNow = () =>
    Effect.map(session.step({}), (stepped) => tree(stepped.tree));
  const sorted = (given: Record<string, string>) =>
    JSON.stringify(
      Object.entries(given).sort(([a], [b]) => a.localeCompare(b)),
    );
  const until = (asked: Record<string, string>) => {
    const expected = { Agents: 'Ready', ...asked };
    return treeNow().pipe(
      Effect.repeat({
        until: (now) => sorted(now) === sorted(expected),
        schedule: Schedule.spaced('20 millis'),
      }),
      Effect.timeoutOrElse({
        duration: '5 seconds',
        orElse: () =>
          Effect.flatMap(treeNow(), (now) =>
            Effect.die(
              new Error(
                `Expected ${JSON.stringify(expected)}, the tree is ${JSON.stringify(now)}`,
              ),
            ),
          ),
      }),
    );
  };
  const run = (fake: string, control: string, payload: object = {}) =>
    session.control({ fake, control, payload });
  const fakeState = (name: string) =>
    session.world().pipe(
      Stream.runHead,
      Effect.map((fakes) =>
        fakes._tag === 'Some'
          ? (fakes.value.find((each) => each.name === name)?.value as Record<
              string,
              unknown
            >)
          : undefined,
      ),
    );
  const asking = () =>
    fakeState('signIn').pipe(
      Effect.repeat({
        until: (now) => now?.['asking'] === true,
        schedule: Schedule.spaced('20 millis'),
      }),
    );
  return { session, until, run, fakeState, asking };
});

const signedIn = (plugins: Record<string, string>) => ({
  Cli: 'SignedIn',
  Tunnel: 'Active',
  Plugins: 'Running',
  ...Object.fromEntries(
    Object.entries(plugins).map(([key, state]) => [`Plugin ${key}`, state]),
  ),
  Chats: 'Ready',
});

describe('the Cli in DevTools, on its Fakes', () => {
  it('shows the Kabuki tree and moves through every scenario by the Fakes alone', async () => {
    const port = await freePort();
    const origin = `http://127.0.0.1:${port}`;
    await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          yield* devtoolsAt(port);
          const world = makeWorld();
          const context = yield* Layer.build(world.layer);
          const app = yield* headless(Cli, {
            name: 'ke-connect',
            input: devInput({
              heartbeatEvery: 30,
              releasesEvery: 30,
              tunnel: { reachEvery: 30 },
            }),
            layer: Layer.succeedContext(context),
          });
          yield* attach(app, {
            url: origin,
            environment: 'fakes',
            name: SESSION,
            world,
          });

          const listed = yield* connected(origin);
          expect(listed.find((each) => each.name === SESSION)).toMatchObject({
            app: 'ke-connect',
            environment: 'fakes',
          });

          const { session, until, run, fakeState, asking } = yield* drive.pipe(
            Effect.provideContext(yield* Layer.build(remote(origin, SESSION))),
          );
          const cli = yield* session.look({ address: 'Cli' });
          expect(cli.actor).toBe('Cli');
          expect(cli.states).toEqual(
            expect.arrayContaining(['SigningIn', 'SignedIn', 'Stopped']),
          );
          expect(
            (yield* session.world().pipe(Stream.runHead)).pipe((fakes) =>
              fakes._tag === 'Some' ? fakes.value.map((each) => each.name) : [],
            ),
          ).toEqual([
            'signIn',
            'heartbeat',
            'cloudflared',
            'runner',
            'releases',
            'server',
            'control',
            'computer',
            'store',
            'agents',
            'secrets',
            'chats',
            'door',
            'target',
          ]);

          yield* until({ Cli: 'SigningIn' });
          yield* asking();
          yield* run('signIn', 'Refuse');
          yield* until({ Cli: 'Stopped' });
          expect((yield* session.look({ address: 'Cli' })).data).toMatchObject({
            why: { _tag: 'Failed', reason: 'The device code was refused' },
          });

          yield* session.fork({ from: 'start' });
          yield* until({ Cli: 'SigningIn' });
          yield* asking();
          yield* run('signIn', 'Approve', { email: 'ada@kestack.test' });
          yield* until(signedIn({ [short('echo', 1)]: 'Ready' }));
          expect((yield* fakeState('heartbeat'))?.['last']).toMatchObject({
            url: 'https://fake-1.trycloudflare.com',
            answer: 'Answered',
          });

          yield* run('heartbeat', 'TurnOn', {
            plugin: 'notes',
            runner: 'process',
          });
          yield* until(
            signedIn({
              [short('echo', 1)]: 'Ready',
              [short('notes', 1)]: 'Ready',
            }),
          );

          yield* run('heartbeat', 'TurnOff', { plugin: 'echo' });
          yield* run('releases', 'Publish', { plugin: 'notes' });
          yield* Effect.sleep('300 millis');
          yield* until(signedIn({ [short('notes', 1)]: 'Ready' }));
          yield* run('control', 'ForceUpdate', { plugin: 'notes' });
          yield* until(signedIn({ [short('notes', 2)]: 'Ready' }));

          yield* run('releases', 'PublishBreaking', { plugin: 'notes' });
          yield* Effect.sleep('300 millis');
          yield* until(signedIn({ [short('notes', 2)]: 'Ready' }));

          yield* run('control', 'ForceUpdate', { plugin: 'notes' });
          yield* until(signedIn({ [short('notes', 3)]: 'Ready' }));
          expect((yield* fakeState('store'))?.['forced']).toEqual([]);

          yield* run('runner', 'FailStarts', { plugin: 'notes' });
          yield* run('runner', 'Crash', { plugin: 'notes' });
          yield* until(signedIn({ [short('notes', 3)]: 'Failed' }));
          yield* run('runner', 'FixStarts', { plugin: 'notes' });
          yield* Effect.sleep('100 millis');
          yield* until(signedIn({ [short('notes', 3)]: 'Failed' }));
          yield* run('computer', 'Restart', { plugin: 'notes' });
          yield* until(signedIn({ [short('notes', 3, 1)]: 'Ready' }));

          yield* run('cloudflared', 'DropTunnel');
          yield* Effect.sleep('100 millis');
          yield* until(signedIn({ [short('notes', 3, 1)]: 'Ready' }));
          expect((yield* fakeState('cloudflared'))?.['url']).toBe(
            'https://fake-2.trycloudflare.com',
          );

          yield* run('cloudflared', 'CutReach');
          yield* Effect.sleep('300 millis');
          yield* run('cloudflared', 'RestoreReach');
          yield* until(signedIn({ [short('notes', 3, 1)]: 'Ready' }));
          expect(
            Number((yield* fakeState('cloudflared'))?.['opened']),
          ).toBeGreaterThanOrEqual(3);

          yield* run('heartbeat', 'GoOffline');
          yield* Effect.sleep('100 millis');
          expect((yield* fakeState('heartbeat'))?.['last']).toMatchObject({
            answer: 'Unsent',
          });
          yield* until(signedIn({ [short('notes', 3, 1)]: 'Ready' }));
          yield* run('heartbeat', 'ComeOnline');

          yield* run('heartbeat', 'ExpireSignIn');
          yield* until({ Cli: 'SigningIn' });
          yield* asking();
          yield* run('signIn', 'Approve', { email: 'ada@kestack.test' });
          yield* until(signedIn({ [short('notes', 3)]: 'Ready' }));

          const back = (yield* session.history({}).pipe(Stream.runHead)).pipe(
            (told) => (told._tag === 'Some' ? told.value.now.head : null),
          );

          yield* run('control', 'Stop');
          yield* until({ Cli: 'Stopped' });
          expect((yield* session.look({ address: 'Cli' })).data).toMatchObject({
            why: { _tag: 'Requested' },
          });

          yield* session.fork({ from: back! });
          yield* until(signedIn({ [short('notes', 3)]: 'Ready' }));
          yield* run('heartbeat', 'RemoveConnection');
          yield* until({ Cli: 'Stopped' });
          expect((yield* session.look({ address: 'Cli' })).data).toMatchObject({
            why: { _tag: 'Removed' },
          });
        }),
      ),
    );
  }, 30_000);
});
