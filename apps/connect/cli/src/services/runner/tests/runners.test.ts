import { execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { readFileSync, statSync } from 'node:fs';
import { createServer, type IncomingHttpHeaders } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Effect, Exit, Fiber, Layer, Scope } from 'effect';
import { FetchHttpClient, HttpClient, HttpClientRequest } from 'effect/http';
import { RpcClient, RpcSerialization } from 'effect/rpc';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  HOST_PATH,
  HostApi,
  type HostStatus,
  TOKEN_HEADER,
  UnknownToken,
} from '@kestack/connect-plugin-contract/server';
import type { Runner as Kind } from '@kestack/connect-plugin-contract/shared';
import { cleanUp, folder } from '../../../tests/fixtures/folders.js';
import { Runner, type RunnerStart } from '../contract/index.js';
import { containerOf, IMAGE } from '../real/docker/runner.js';
import { hostAddress } from '../real/host.js';
import { layer as runnerLayer } from '../real/index.js';

afterEach(() => {
  vi.unstubAllEnvs();
  cleanUp();
});

process.env['NODE_OPTIONS'] = [
  process.env['NODE_OPTIONS'],
  '--conditions=@kestack/source',
]
  .filter(Boolean)
  .join(' ');

const fixture = (name: string) =>
  fileURLToPath(new URL(`../../../tests/fixtures/${name}`, import.meta.url));

const TOKEN = 'runner-token';

const COMPUTER = 'computer-1';

const CREDENTIAL = 'signed.credential';
const CLOUD = 'https://connect.kishore.test';

const dockerUp = (() => {
  try {
    execFileSync('docker', ['info'], { stdio: 'ignore', timeout: 15_000 });
    return true;
  } catch {
    return false;
  }
})();

const fakeHost = () =>
  Effect.acquireRelease(
    Effect.callback<{
      readonly port: number;
      readonly heard: Array<IncomingHttpHeaders>;
      readonly close: () => void;
    }>((resume) => {
      const heard: Array<IncomingHttpHeaders> = [];
      const server = createServer((request, response) => {
        heard.push(request.headers);
        response.writeHead(204);
        response.end();
      });
      server.listen(0, hostAddress(), () =>
        resume(
          Effect.succeed({
            port: (server.address() as AddressInfo).port,
            heard,
            close: () => {
              server.closeAllConnections();
              server.close();
            },
          }),
        ),
      );
    }),
    ({ close }) => Effect.sync(close),
  );

const live = <A, E>(effect: Effect.Effect<A, E, Runner | Scope.Scope>) =>
  Effect.runPromise(
    Effect.scoped(
      effect.pipe(Effect.provide(runnerLayer(CLOUD, '/no/packages'))),
    ),
  );

const startOf = (
  file: string,
  hostPort: number,
  id = `test/bare/${Math.random().toString(36).slice(2, 8)}`,
  token = TOKEN,
): Effect.Effect<RunnerStart, never, Runner> =>
  Effect.gen(function* () {
    const root = folder();
    return {
      id,
      file,
      data: join(root, 'data'),
      computer: COMPUTER,
      port: yield* Effect.orDie((yield* Runner).port),
      hostPort,
      token,
      credential: CREDENTIAL,
      log: join(root, 'plugin.log'),
      env: {},
    };
  });

const answered = (port: number, token: string | null) =>
  Effect.promise(async () => {
    for (let tries = 0; tries < 200; tries++) {
      try {
        const response = await fetch(`http://127.0.0.1:${port}/rpc`, {
          headers: token === null ? {} : { [TOKEN_HEADER]: token },
        });
        return {
          status: response.status,
          body: response.status === 200 ? await response.json() : null,
        };
      } catch {
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
    }
    throw new Error(`nothing answered on ${port}`);
  });

const runsBare = (kind: Kind) =>
  live(
    Effect.gen(function* () {
      const host = yield* fakeHost();
      const runner = (yield* Runner).runner(kind);
      expect(yield* runner.available).toEqual({ _tag: 'Available' });
      const start = yield* startOf(fixture('bare.mjs'), host.port);
      const running = yield* Effect.orDie(runner.start(start));
      const ok = yield* answered(start.port, TOKEN);
      expect(ok.status).toBe(200);
      expect(ok.body).toMatchObject({
        path: '/rpc',
        data: ['started.txt'],
        uid: process.getuid?.() ?? null,
        computer: COMPUTER,
        credential: CREDENTIAL,
      });
      expect((yield* answered(start.port, null)).status).toBe(401);
      expect(statSync(join(start.data, 'started.txt')).uid).toBe(
        process.getuid?.(),
      );
      expect(host.heard.map((headers) => headers[TOKEN_HEADER])).toEqual([
        TOKEN,
      ]);
      yield* running.stop;
      const exited = yield* running.exited;
      expect(exited.log).toEqual(
        expect.arrayContaining([
          'bare is up',
          'the host answered 204',
          'bare is stopping',
        ]),
      );
      expect(readFileSync(start.log, 'utf8')).toContain('bare is up');
      return start;
    }),
  );

const exitsWithItsCode = (kind: Kind) =>
  live(
    Effect.gen(function* () {
      const start = yield* startOf(fixture('crash.mjs'), 1);
      const running = yield* Effect.orDie(
        (yield* Runner).runner(kind).start(start),
      );
      const exited = yield* running.exited;
      expect(exited.code).toBe(3);
      expect(exited.log).toEqual(
        expect.arrayContaining(['starting up', 'cannot read the config']),
      );
    }),
  );

describe('the Process Runner', () => {
  it(
    'answers with every check that failed, read from the last line the Plugin says, without its data or token',
    () =>
      live(
        Effect.gen(function* () {
          const runner = (yield* Runner).runner('process');
          vi.stubEnv('PLUGIN_DATA', '/somewhere');
          vi.stubEnv('CONNECT_TOKEN', TOKEN);
          expect(yield* runner.checks(fixture('checks.mjs'))).toEqual([
            'Install git.',
            'Install node.',
          ]);
          const [why] = yield* runner.checks(fixture('crash.mjs'));
          expect(why).toContain('Its setup checks could not run');
        }),
      ),
    30_000,
  );

  it(
    'runs a Plugin on its port, with its data folder, its token and the Host API’s URL, until stopped',
    () => runsBare('process'),
    30_000,
  );

  it(
    'gives back the exit code and the last lines',
    () => exitsWithItsCode('process'),
    30_000,
  );

  it(
    'starts a Plugin on a data folder only once the one before it there has stopped',
    () =>
      live(
        Effect.gen(function* () {
          const host = yield* fakeHost();
          const runner = (yield* Runner).runner('process');
          const first = yield* startOf(fixture('bare.mjs'), host.port);
          const before = yield* Scope.make();
          const running = yield* Effect.orDie(
            runner.start(first).pipe(Scope.provide(before)),
          );
          yield* answered(first.port, TOKEN);
          const second = {
            ...first,
            port: yield* Effect.orDie((yield* Runner).port),
          };
          const next = yield* Effect.forkChild(
            Effect.orDie(runner.start(second)),
          );
          yield* Effect.sleep('300 millis');
          expect(next.pollUnsafe()).toBeUndefined();
          yield* Scope.close(before, Exit.void);
          expect((yield* running.exited).log).toContain('bare is stopping');
          yield* Fiber.join(next);
          expect((yield* answered(second.port, TOKEN)).status).toBe(200);
        }),
      ),
    30_000,
  );

  it(
    'never runs two Plugins on one data folder at once',
    () =>
      live(
        Effect.gen(function* () {
          const host = yield* fakeHost();
          const plugins = yield* Runner;
          const runner = plugins.runner('process');
          const first = yield* startOf(fixture('bare.mjs'), host.port);
          const scope = yield* Scope.make();
          const old = yield* Effect.orDie(
            runner.start(first).pipe(Effect.provideService(Scope.Scope, scope)),
          );
          yield* answered(first.port, TOKEN);
          const second = { ...first, port: yield* Effect.orDie(plugins.port) };
          yield* Effect.forkScoped(
            Effect.sleep('300 millis').pipe(
              Effect.andThen(Scope.close(scope, Exit.void)),
            ),
          );
          yield* Effect.orDie(runner.start(second));
          expect((yield* old.exited).log).toContain('bare is stopping');
          expect((yield* answered(second.port, TOKEN)).status).toBe(200);
        }),
      ),
    30_000,
  );
});

describe.skipIf(!dockerUp)('the Docker Runner', () => {
  it('runs a Plugin in a container as the User, published only on 127.0.0.1, until stopped', async () => {
    const start = await runsBare('docker');
    const left = execFileSync(
      'docker',
      ['ps', '--all', '--quiet', '--filter', `name=^${containerOf(start.id)}$`],
      { encoding: 'utf8' },
    );
    expect(left.trim()).toBe('');
  }, 300_000);

  it(
    'gives back the exit code and the last lines',
    () => exitsWithItsCode('docker'),
    120_000,
  );

  it(
    'removes a container left by a crash under the Plugin’s name before it starts',
    () =>
      live(
        Effect.gen(function* () {
          const host = yield* fakeHost();
          const plugins = yield* Runner;
          const start = yield* startOf(fixture('bare.mjs'), host.port);
          execFileSync('docker', [
            'run',
            '--detach',
            '--name',
            containerOf(start.id),
            IMAGE,
            'sleep',
            '300',
          ]);
          yield* Effect.orDie(plugins.runner('docker').start(start));
          expect((yield* answered(start.port, TOKEN)).status).toBe(200);
        }),
      ),
    120_000,
  );

  it(
    'says Docker is not available when there is no docker to run',
    () =>
      live(
        Effect.gen(function* () {
          const path = process.env['PATH'];
          process.env['PATH'] = folder();
          try {
            expect(yield* (yield* Runner).runner('docker').available).toEqual({
              _tag: 'Unavailable',
              why: 'Docker is not available',
            });
          } finally {
            process.env['PATH'] = path;
          }
        }),
      ),
    30_000,
  );
});

const hosted = Effect.gen(function* () {
  const told = new Map<string, Array<HostStatus>>();
  const credentials = new Map<string, string>();
  const known = (token: string) =>
    told.has(token) ? Effect.void : Effect.fail(new UnknownToken());
  const port = yield* Effect.orDie(
    (yield* Runner).host({
      setStatus: (token, status) =>
        Effect.andThen(
          known(token),
          Effect.sync(() => void told.get(token)?.push(status)),
        ),
      credential: (token) =>
        Effect.andThen(
          known(token),
          Effect.sync(() => credentials.get(token) ?? ''),
        ),
      models: (token) => Effect.as(known(token), []),
    }),
  );
  return { port, told, credentials };
});

type Host = Effect.Success<typeof hosted>;

const hostOver = (port: number, token: string) =>
  Effect.gen(function* () {
    const protocol = yield* Layer.build(
      RpcClient.layerProtocolHttp({
        url: `http://127.0.0.1:${port}${HOST_PATH}`,
        transformClient: HttpClient.mapRequest(
          HttpClientRequest.setHeader(TOKEN_HEADER, token),
        ),
      }).pipe(
        Layer.provide([FetchHttpClient.layer, RpcSerialization.layerNdjson]),
      ),
    );
    return yield* RpcClient.make(HostApi).pipe(Effect.provideContext(protocol));
  });

const settled = (statuses: ReadonlyArray<HostStatus>) =>
  statuses.some((each) => each._tag === 'Ready' || each._tag === 'Failed');

const started = (host: Host, file: string) =>
  Effect.gen(function* () {
    const token = randomBytes(16).toString('hex');
    const told: Array<HostStatus> = [];
    host.told.set(token, told);
    const start = yield* startOf(
      file,
      host.port,
      `test/echo/${token.slice(0, 6)}`,
      token,
    );
    const running = yield* Effect.orDie(
      (yield* Runner).runner('process').start(start),
    );
    yield* Effect.promise(async () => {
      for (let tries = 0; tries < 600 && !settled(told); tries++)
        await new Promise((resolve) => setTimeout(resolve, 50));
    });
    if (!settled(told)) console.log(readFileSync(start.log, 'utf8'));
    return { ...start, running, told };
  });

describe('a Plugin and the Host API', () => {
  it(
    'says what it is starting on, then that it is ready',
    () =>
      live(
        Effect.gen(function* () {
          const host = yield* hosted;
          const echo = yield* started(host, fixture('echo.mjs'));
          expect(echo.told).toEqual([
            { _tag: 'Line', text: 'finding its notes', kind: 'success' },
            { _tag: 'Ready' },
          ]);
        }),
      ),
    30_000,
  );

  it(
    'says why it failed when it cannot run, and logs it',
    () =>
      live(
        Effect.gen(function* () {
          const host = yield* hosted;
          const failing = yield* started(host, fixture('failing.mjs'));
          expect(failing.told).toEqual([
            { _tag: 'Line', text: 'reading its config', kind: 'success' },
            { _tag: 'Failed', why: 'its config file is missing' },
          ]);
          expect((yield* failing.running.exited).log).toContain(
            'no config at ~/.echo',
          );
        }),
      ),
    30_000,
  );

  it(
    'hands a known token its newest Credential, and refuses any other',
    () =>
      live(
        Effect.gen(function* () {
          const host = yield* hosted;
          host.told.set('known', []);
          host.credentials.set('known', 'first');
          const known = yield* hostOver(host.port, 'known');
          expect(yield* known.Credential()).toBe('first');
          host.credentials.set('known', 'second');
          expect(yield* known.Credential()).toBe('second');
          yield* known.SetStatus({ status: { _tag: 'Ready' } });
          expect(host.told.get('known')).toEqual([{ _tag: 'Ready' }]);
          const stranger = yield* hostOver(host.port, 'stranger');
          expect(yield* Effect.flip(stranger.Credential())).toBeInstanceOf(
            UnknownToken,
          );
          expect(
            yield* Effect.flip(
              stranger.SetStatus({ status: { _tag: 'Ready' } }),
            ),
          ).toBeInstanceOf(UnknownToken);
        }),
      ),
    30_000,
  );
});
