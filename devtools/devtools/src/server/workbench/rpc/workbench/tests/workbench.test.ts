import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Effect, Layer, Schedule } from 'effect';
import { FetchHttpClient } from 'effect/http';
import { RpcClient, RpcSerialization } from 'effect/rpc';
import { describe, expect, it } from 'vitest';
import { makeDevtoolsServer } from '../../../../index.js';
import { WORKBENCH_RPC_PATH, WorkbenchRpcs } from '../contract/index.js';

const WORKBENCH = `
const reference = (app) => ({ _tag: 'Reference', app, of: 'url' });
const program = { folder: '.', run: { _tag: 'Command', command: 'x', serves: true } };
export default { apps: {
  auth: { name: 'auth', group: null, instances: 'one-per-worktree', ways: [
    { name: 'fake', env: {}, data: { _tag: 'Folder', folder: '.data' }, ...program },
    { name: 'google', env: {}, ...program },
  ] },
  'connect/ui': { name: 'ui', group: 'connect', instances: 'one-per-worktree', ways: [
    { name: 'default', folder: '.', env: { AUTH_URL: reference('auth') },
      run: { _tag: 'StaticSite', files: 'dist', routes: { '/auth': reference('auth') } } },
  ] },
  worker: { name: 'worker', group: null, instances: 'one-per-worktree', ways: [
    { name: 'default', folder: '.', build: 'echo built', env: {},
      run: { _tag: 'Command', command: 'while :; do sleep 0.1; done', serves: false } },
  ] },
} };`;

const freePort = () =>
  new Promise<number>((resolve) => {
    const server = createServer().listen(0, '127.0.0.1', () => {
      const { port } = server.address() as AddressInfo;
      server.close(() => resolve(port));
    });
  });

const shop = () => {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'rpc-')));
  const main = join(root, 'shop');
  mkdirSync(main);
  execFileSync('git', ['init', '-q', '-b', 'main', main]);
  return { main, dataFolder: join(root, 'data') };
};

const makeClient = Effect.fn(function* (dataFolder: string) {
  const port = yield* Effect.promise(freePort);
  yield* Layer.build(
    makeDevtoolsServer({
      port,
      version: '0.0.0',
      skipUiCheck: true,
      uiRoot: '/nowhere',
      dataFolder,
    }),
  );
  const protocol = yield* Layer.build(
    RpcClient.layerProtocolHttp({
      url: `http://127.0.0.1:${port}${WORKBENCH_RPC_PATH}`,
    }).pipe(
      Layer.provide(RpcSerialization.layerNdjson),
      Layer.provide(FetchHttpClient.layer),
    ),
  );
  return yield* RpcClient.make(WorkbenchRpcs).pipe(Effect.provide(protocol));
});

describe('the Workbench over RPC', () => {
  it('adds a project, and lists the apps of a worktree', () =>
    Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const { main, dataFolder } = shop();
          const client = yield* makeClient(dataFolder);
          yield* client.addProject({ folder: main });
          const asked = { project: 'shop', worktree: 'main' };
          expect(yield* Effect.flip(client.apps(asked))).toMatchObject({
            _tag: 'WorkbenchUnreadable',
            message: 'main has no workbench.ts.',
          });

          writeFileSync(join(main, 'workbench.ts'), WORKBENCH);
          expect(yield* client.projects()).toMatchObject([
            { id: 'shop', worktrees: [{ id: 'main', hasWorkbench: true }] },
          ]);
          expect(yield* client.apps(asked)).toEqual([
            {
              id: 'auth',
              name: 'auth',
              group: null,
              ways: ['fake', 'google'].map((name) => ({
                name,
                address: 'https://auth.main.shop.kishore.computer',
                isWebApp: false,
                hasBuild: false,
                missingSecrets: [],
              })),
              instances: 'one-per-worktree',
              uses: [],
              data: '.data',
              about: null,
              onlyForTests: false,
            },
            {
              id: 'connect/ui',
              name: 'ui',
              group: 'connect',
              ways: [
                {
                  name: 'default',
                  address: 'https://ui.connect.main.shop.kishore.computer',
                  isWebApp: true,
                  hasBuild: false,
                  missingSecrets: [],
                },
              ],
              instances: 'one-per-worktree',
              uses: ['auth'],
              data: null,
              about: null,
              onlyForTests: false,
            },
            {
              id: 'worker',
              name: 'worker',
              group: null,
              ways: [
                {
                  name: 'default',
                  address: null,
                  isWebApp: false,
                  hasBuild: true,
                  missingSecrets: [],
                },
              ],
              instances: 'one-per-worktree',
              uses: [],
              data: null,
              about: null,
              onlyForTests: false,
            },
          ]);

          const started = {
            ...asked,
            what: { _tag: 'App', app: 'worker', way: 'default' },
            takeOver: false,
            rebuild: false,
          } as const;
          expect(yield* client.start(started)).toMatchObject([
            { name: 'worker' },
          ]);
          const status = Effect.map(client.instances(), (all) =>
            all.map((one) => `${one.id} ${one.status}`),
          );
          yield* status.pipe(
            Effect.repeat({
              until: ([one]) => one === 'shop/main/worker Running',
              schedule: Schedule.spaced('50 millis'),
            }),
            Effect.timeout('5 seconds'),
          );
          const { text } = yield* client.log({ ...asked, name: 'worker' });
          expect(text).toContain('$ echo built\nbuilt\n$ while');
          yield* client.stop({ ...asked, what: { _tag: 'All' } });
          expect(yield* status).toEqual(['shop/main/worker Stopped']);

          yield* client.removeProject({ id: 'shop' });
          expect(yield* client.projects()).toEqual([]);
        }),
      ),
    ));
});
