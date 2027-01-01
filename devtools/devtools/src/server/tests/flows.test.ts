import { mkdirSync, writeFileSync } from 'node:fs';
import { request as httpRequest } from 'node:http';
import { request as httpsRequest } from 'node:https';
import { createServer } from 'node:net';
import { join } from 'node:path';
import { Effect, Layer } from 'effect';
import { expect, it } from 'vitest';
import { makeDevtoolsServer } from '../index.js';
import { makeShop } from '../workbench/services/instances/tests/shop.js';

const PATH = '/flows/shop/main/web/';

const isFree = (port: number) =>
  new Promise<boolean>((resolve) => {
    const server = createServer()
      .once('error', () => resolve(false))
      .listen(port, () => server.close(() => resolve(true)));
  });

const NEVER_HANDED_OUT = { first: 20_000, many: 10_000 };

const freePorts = async () => {
  for (;;) {
    const { first, many } = NEVER_HANDED_OUT;
    const port = first + Math.floor(Math.random() * many);
    if ((await isFree(port)) && (await isFree(port + 1))) return port;
  }
};

const shopWithFlows = () => {
  const { main, dataFolder } = makeShop();
  const folder = join(main, '.workbench/flows/web');
  mkdirSync(join(folder, 'site'), { recursive: true });
  writeFileSync(join(folder, 'site/index.html'), 'the app');
  writeFileSync(
    join(folder, 'built.json'),
    JSON.stringify({ app: 'web', worktree: 'main', path: PATH, builtAt: 1 }),
  );
  mkdirSync(dataFolder);
  writeFileSync(
    join(dataFolder, 'projects.json'),
    JSON.stringify({ projects: [main] }),
  );
  return dataFolder;
};

const ask = (send: typeof httpRequest, port: number, path: string) =>
  new Promise<{ status: number; text: string }>((resolve, reject) => {
    const options = {
      host: '127.0.0.1',
      port,
      path,
      rejectUnauthorized: false,
    };
    send(options, (answer) => {
      let text = '';
      answer.on('data', (more) => (text += more));
      answer.on('end', () => resolve({ status: answer.statusCode ?? 0, text }));
    })
      .on('error', reject)
      .end();
  });

const untilAnswers = async (port: number, path: string) => {
  for (;;)
    try {
      return await ask(httpsRequest, port, path);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ECONNREFUSED') throw error;
      await new Promise((resolve) => setImmediate(resolve));
    }
};

it('serves again what was built before it started, and on the Wi-Fi nothing but that', () =>
  Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const port = yield* Effect.promise(freePorts);
        yield* Layer.build(
          makeDevtoolsServer({
            port,
            version: '0.0.0',
            skipUiCheck: true,
            uiRoot: '/nowhere',
            dataFolder: shopWithFlows(),
          }),
        );
        yield* Effect.promise(async () => {
          const here = await ask(httpRequest, port, PATH);
          expect(here).toEqual({ status: 200, text: 'the app' });
          const there = await untilAnswers(port + 1, PATH);
          expect(there).toEqual(here);
          for (const path of ['/', '/mcp', '/health', '/rpc/workbench'])
            expect((await ask(httpsRequest, port + 1, path)).status, path).toBe(
              404,
            );
        });
      }),
    ),
  ));
