import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Effect, Layer } from 'effect';
import { HttpRouter } from 'effect/http';
import { NodeHttpServer } from '@effect/platform-node';
import { expect, it } from 'vitest';
import { FlowSites } from '../../../services/flow-sites/contract/index.js';
import { flowRoutes } from '../real/index.js';

const root = mkdtempSync(join(tmpdir(), 'flows-'));
const files = join(root, 'site');
mkdirSync(join(files, 'assets'), { recursive: true });
writeFileSync(join(root, 'secret.txt'), 'secret');
writeFileSync(join(files, 'index.html'), 'the app');
writeFileSync(join(files, 'assets/one.js'), 'code');

const PATH = '/flows/shop/main/web/';
const noted = { flagged: { at: 1, flows: ['buys'] }, tested: { buys: null } };

const sites = Layer.succeed(FlowSites)({
  list: Effect.succeed([
    {
      app: '<web>',
      worktree: 'main',
      path: PATH,
      builtAt: 1,
      folder: root,
      files,
    },
  ]),
  noted: () => Effect.succeed(noted),
  build: () => Effect.die('not here'),
  flag: () => Effect.void,
  keepTested: () => Effect.void,
});

it('serves the files of a build, its page for every screen, and nothing beside it', async () => {
  const { handler, dispose } = HttpRouter.toWebHandler(
    flowRoutes.pipe(
      Layer.provide(sites),
      Layer.provideMerge(NodeHttpServer.layerHttpServices),
    ),
    { disableLogger: true },
  );
  const get = async (path: string) => {
    const answer = await handler(new Request(`http://devtools${path}`));
    return { status: answer.status, text: await answer.text(), answer };
  };
  expect((await get(PATH)).text).toBe('the app');
  expect((await get(`${PATH}chats/1`)).text).toBe('the app');
  const asset = await get(`${PATH}assets/one.js`);
  expect(asset.text).toBe('code');
  expect(asset.answer.headers.get('content-type')).toContain('javascript');
  expect((await get(`${PATH}assets/two.js`)).status).toBe(404);
  expect(JSON.parse((await get(`${PATH}flows.json`)).text)).toEqual(noted);
  for (const way of [
    '%2e%2e/secret.txt',
    '..%2fsecret.txt',
    '%2e%2e%2fsecret.txt',
  ])
    expect((await get(`${PATH}${way}`)).text, way).not.toContain('secret');
  expect((await get(PATH.slice(0, -1))).answer.headers.get('location')).toBe(
    PATH,
  );
  expect((await get('/flows/shop/other/web/')).status).toBe(404);
  const listed = (await get('/flows/')).text;
  expect(listed).toContain(`href="${PATH}"`);
  expect(listed).not.toContain('<web>');
  await dispose();
});
