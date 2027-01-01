import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { createServer, request } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Effect, Fiber } from 'effect';
import { describe, expect, it } from 'vitest';
import { Processes } from '../contract/index.js';
import { processesLayer } from '../real/index.js';
import { keeperProgram } from '../../../../shared/keeper.js';

const folder = () => mkdtempSync(join(tmpdir(), 'processes-'));

const run = <A, E>(effect: Effect.Effect<A, E, Processes>) =>
  Effect.runPromise(Effect.provide(effect, processesLayer));

const asked = (command: string, at = folder()) => ({
  command,
  folder: at,
  env: { GREETING: 'hello' },
  log: join(at, 'log'),
});

const command = (given: ReturnType<typeof asked>) =>
  Effect.flatMap(Processes, (processes) => processes.command(given));

const isAlive = (pid: number) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
};

const pidsIn = (log: string) => {
  try {
    return readFileSync(log, 'utf8').trim().split('\n').map(Number);
  } catch {
    return [];
  }
};

const freePort = async () => {
  const server = createServer().listen(0, '127.0.0.1');
  await once(server, 'listening');
  const { port } = server.address() as AddressInfo;
  server.close();
  return port;
};

const TWO_THAT_IGNORE_TERM = `trap '' TERM; (trap '' TERM; while :; do sleep 0.1; done) & echo $$; echo $!; wait; while :; do sleep 0.1; done`;

describe('a command', () => {
  it('runs in its folder with its env, writes to its log, and answers its code', async () => {
    const given = asked('echo $GREETING; pwd; echo oops >&2; exit 3');
    expect(await run(command(given))).toBe(3);
    const [greeting, at, error] = readFileSync(given.log, 'utf8').split('\n');
    expect(greeting).toBe('hello');
    expect(at).toContain(given.folder);
    expect(error).toBe('oops');
  });

  it('keeps DevTools’ own node settings, and the DevTools it was itself given, from it', async () => {
    const given = asked(
      'echo "[$npm_lifecycle_event$NODE_OPTIONS$NODE_ENV$KABUKI_DEVTOOLS_URL]"',
    );
    process.env['npm_lifecycle_event'] = 'test';
    process.env['KABUKI_DEVTOOLS_URL'] = 'http://127.0.0.1:1';
    await run(command(given));
    expect(readFileSync(given.log, 'utf8')).toBe('[]\n');
    delete process.env['KABUKI_DEVTOOLS_URL'];
  });

  it('takes everything it started with it when it ends by itself', async () => {
    const given = asked('sleep 60 & echo $!');
    expect(await run(command(given))).toBe(0);
    const [left = 0] = pidsIn(given.log);
    expect(left).toBeGreaterThan(0);
    expect(isAlive(left)).toBe(false);
  });

  it('is gone, with everything it started, once interrupted', async () => {
    const given = asked('sleep 60 & echo $!; echo $$; wait');
    await run(
      Effect.gen(function* () {
        const running = yield* Effect.forkChild(command(given));
        yield* Effect.promise(() =>
          expect
            .poll(() => pidsIn(given.log).length, { timeout: 5_000 })
            .toBe(2),
        );
        yield* Fiber.interrupt(running);
      }),
    );
    expect(pidsIn(given.log).map(isAlive)).toEqual([false, false]);
  });

  it('is killed when it does not stop in time, even after DevTools is killed outright', async () => {
    const given = asked(TWO_THAT_IGNORE_TERM);
    const parent = spawn(
      process.execPath,
      [
        '-e',
        `const { spawn } = require('node:child_process');
        spawn(process.execPath, ['-e', ${JSON.stringify(keeperProgram(200))}, process.argv[1]], { detached: true, stdio: ['pipe', 'inherit', 'inherit'] });`,
        given.command,
      ],
      { stdio: ['ignore', 'pipe', 'inherit'] },
    );
    const [printed] = (await once(parent.stdout, 'data')) as [Buffer];
    const pids = String(printed).trim().split('\n').map(Number);
    expect(pids.every(isAlive)).toBe(true);
    parent.kill('SIGKILL');
    await expect.poll(() => pids.some(isAlive), { timeout: 9000 }).toBe(false);
  });

  it('fails when its folder is not there', async () => {
    const given = { ...asked('true'), folder: '/not/there' };
    const failed = await run(Effect.flip(command(given)));
    expect(failed._tag).toBe('ProcessFailed');
  });
});

describe('a static site', () => {
  const site = (files: string, port: number, routes = {}) =>
    Effect.flatMap(Processes, (processes) =>
      processes.staticSite({
        files,
        host: null,
        port,
        routes,
        certificate: null,
      }),
    );

  it('serves its files, index.html for other paths, and passes its routes on', async () => {
    const files = folder();
    writeFileSync(join(files, 'index.html'), '<title>Shop</title>');
    writeFileSync(join(files, 'app.js'), 'run()');
    const cloud = createServer((request, response) => {
      response.end(`${request.method} ${request.url}`);
    }).listen(0, '127.0.0.1');
    await once(cloud, 'listening');
    const cloudAt = `http://127.0.0.1:${(cloud.address() as AddressInfo).port}`;
    const port = await freePort();
    const get = (path: string, init = {}) =>
      fetch(`http://127.0.0.1:${port}${path}`, init);
    await run(
      Effect.gen(function* () {
        const serving = yield* Effect.forkChild(
          site(files, port, { '/cloud': cloudAt }),
        );
        yield* Effect.promise(async () => {
          await expect
            .poll(() =>
              get('/').then(
                ({ status }) => status,
                () => 0,
              ),
            )
            .toBe(200);
          const script = await get('/app.js');
          expect(script.headers.get('content-type')).toBe('text/javascript');
          expect(await script.text()).toBe('run()');
          expect(await (await get('/orders/7')).text()).toContain('Shop');
          expect((await get('/gone.js')).status).toBe(404);
          expect((await get('/..%2f..%2fetc%2fpasswd')).status).toBe(200);
          const passed = await get('/cloud/rpc?x=1', { method: 'POST' });
          expect(await passed.text()).toBe('POST /rpc?x=1');
          expect(await (await get('/clouds')).text()).toContain('Shop');
        });
        yield* Fiber.interrupt(serving);
      }),
    );
    cloud.close();
    await expect(get('/')).rejects.toThrow();
  });

  it('passes the WebSockets of its own pages on, without where they came from', async () => {
    const files = folder();
    writeFileSync(join(files, 'index.html'), '');
    const heard: Array<string | undefined> = [];
    const cloud = createServer().listen(0, '127.0.0.1');
    cloud.on('upgrade', (request, socket) => {
      heard.push(request.url, request.headers.origin);
      socket.write(
        'HTTP/1.1 101 Switching Protocols\r\nUpgrade: echo\r\nConnection: Upgrade\r\n\r\n',
      );
      socket.pipe(socket);
    });
    await once(cloud, 'listening');
    const cloudAt = `http://127.0.0.1:${(cloud.address() as AddressInfo).port}`;
    const port = await freePort();
    const dial = (path: string, origin: string, host = `127.0.0.1:${port}`) =>
      new Promise<string>((resolve, reject) => {
        const asked = request(`http://127.0.0.1:${port}${path}`, {
          headers: { connection: 'Upgrade', upgrade: 'echo', origin, host },
        });
        asked.on('error', reject);
        asked.on('response', ({ statusCode }) => resolve(`${statusCode}`));
        asked.on('upgrade', (_, socket) => {
          socket.once('data', (data) => {
            socket.destroy();
            resolve(String(data));
          });
          socket.write('hello');
        });
        asked.end();
      });
    await run(
      Effect.gen(function* () {
        const serving = yield* Effect.forkChild(
          site(files, port, { '/cloud': cloudAt }),
        );
        yield* Effect.promise(async () => {
          const own = `http://127.0.0.1:${port}`;
          await expect
            .poll(() => dial('/cloud/live?x=1', own).catch(() => ''))
            .toBe('hello');
          expect(heard).toEqual(['/live?x=1', undefined]);
          expect(await dial('/cloud/live', 'https://elsewhere')).toBe('403');
          expect(await dial('/live', own)).toBe('403');
          const rebound = `elsewhere:${port}`;
          expect(await dial('/cloud/live', `http://${rebound}`, rebound)).toBe(
            '403',
          );
        });
        yield* Fiber.interrupt(serving);
      }),
    );
    cloud.close();
  });

  it('fails without files, and when its port is taken', async () => {
    const files = folder();
    const port = await freePort();
    expect((await run(Effect.flip(site(files, port)))).message).toBe(
      `There is no index.html in ${files}.`,
    );
    writeFileSync(join(files, 'index.html'), '');
    const other = createServer().listen(port, '127.0.0.1');
    await once(other, 'listening');
    expect((await run(Effect.flip(site(files, port)))).message).toContain(
      'EADDRINUSE',
    );
    other.close();
  });
});
