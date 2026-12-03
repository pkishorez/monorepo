import { execFileSync } from 'node:child_process';
import { readFileSync, statSync } from 'node:fs';
import { createServer, type IncomingHttpHeaders } from 'node:http';
import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Effect, Exit, Layer, Scope } from 'effect';
import { afterEach, describe, expect, it } from 'vitest';
import { TOKEN_HEADER } from '@kestack/connect-plugin/host';
import type { Runner } from '../../../server/rpc/heartbeat/contract/index.js';
import { cleanUp, folder } from '../../../tests/fixtures/releases.js';
import { layer as locksLayer } from '../../locks/real/index.js';
import { layer as registryLayer } from '../../registry/real/index.js';
import { Plugins, type RunnerStart } from '../contract/index.js';
import { containerOf, IMAGE } from '../real/docker/runner.js';
import { hostAddress } from '../real/host.js';
import { layer as pluginsLayer } from '../real/index.js';

afterEach(cleanUp);

const fixture = (name: string) =>
  fileURLToPath(new URL(`../../../tests/fixtures/${name}`, import.meta.url));

const TOKEN = 'runner-token';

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

const live = <A, E>(effect: Effect.Effect<A, E, Plugins | Scope.Scope>) =>
  Effect.runPromise(
    Effect.scoped(
      effect.pipe(
        Effect.provide(
          pluginsLayer(folder()).pipe(
            Layer.provide(
              registryLayer({
                folder: folder(),
                cache: folder(),
                cloud: 'http://127.0.0.1:9',
              }),
            ),
            Layer.provide(locksLayer),
          ),
        ),
      ),
    ),
  );

const startOf = (
  file: string,
  hostPort: number,
  id = `test/bare/${Math.random().toString(36).slice(2, 8)}`,
): Effect.Effect<RunnerStart, never, Plugins> =>
  Effect.gen(function* () {
    const root = folder();
    return {
      id,
      file,
      data: join(root, 'data'),
      assets: '/plugin-assets/test/bare/default',
      port: yield* Effect.orDie((yield* Plugins).port),
      hostPort,
      token: TOKEN,
      log: join(root, 'plugin.log'),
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

const runsBare = (kind: Runner) =>
  live(
    Effect.gen(function* () {
      const host = yield* fakeHost();
      const plugins = yield* Plugins;
      const runner = plugins.runner(kind);
      expect(yield* runner.available).toEqual({ _tag: 'Available' });
      const start = yield* startOf(fixture('bare.mjs'), host.port);
      const running = yield* Effect.orDie(runner.start(start));
      const ok = yield* answered(start.port, TOKEN);
      expect(ok.status).toBe(200);
      expect(ok.body).toMatchObject({
        path: '/rpc',
        data: ['started.txt'],
        uid: process.getuid?.() ?? null,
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

const exitsWithItsCode = (kind: Runner) =>
  live(
    Effect.gen(function* () {
      const plugins = yield* Plugins;
      const start = yield* startOf(fixture('crash.mjs'), 1);
      const running = yield* Effect.orDie(plugins.runner(kind).start(start));
      const exited = yield* running.exited;
      expect(exited.code).toBe(3);
      expect(exited.log).toEqual(
        expect.arrayContaining(['starting up', 'cannot read the config']),
      );
    }),
  );

describe('the Process Runner', () => {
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
    'never runs two Plugins on one data folder at once',
    () =>
      live(
        Effect.gen(function* () {
          const host = yield* fakeHost();
          const plugins = yield* Plugins;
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
    'removes a container left by a crash under the Instance’s name before it starts',
    () =>
      live(
        Effect.gen(function* () {
          const host = yield* fakeHost();
          const plugins = yield* Plugins;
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
            expect(yield* (yield* Plugins).runner('docker').available).toEqual({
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
