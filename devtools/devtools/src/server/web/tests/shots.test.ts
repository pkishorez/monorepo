import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { NodeHttpServer } from '@effect/platform-node';
import { Effect, Layer, Stream } from 'effect';
import { HttpRouter } from 'effect/http';
import { afterEach, beforeEach, expect, it } from 'vitest';

import { Kabuki } from '../../kabuki/index.js';
import { shotsLive } from '../shots.js';

let folder: string;

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'shots-'));
});
afterEach(() => rmSync(folder, { recursive: true, force: true }));

it('serves the picture of a Story under another, and nothing it does not hold', async () => {
  const file = join(folder, 'pays.png');
  writeFileSync(file, 'picture');
  const story = {
    id: 'opens/pays',
    name: 'pays',
    depth: 1,
    mobile: { _tag: 'Taken', file, at: 1 },
    desktop: { _tag: 'Absent' },
  };
  const kabuki = Layer.succeed(Kabuki)({
    fakeApps: undefined as never,
    fakeApp: (id) =>
      id === 'shop' ? ({ model: { stories: [story] } } as never) : undefined,
    known: Stream.empty,
    shots: () => Stream.empty,
  });
  const { handler, dispose } = HttpRouter.toWebHandler(
    shotsLive.pipe(
      Layer.provide(kabuki),
      Layer.provideMerge(NodeHttpServer.layerHttpServices),
    ),
  );
  const get = (path: string) =>
    Effect.runPromise(
      Effect.promise(() => handler(new Request(`http://devtools${path}`))),
    );
  const found = await get('/shots/shop/mobile/opens/pays.png?at=1');
  expect(found.status).toBe(200);
  expect(await found.text()).toBe('picture');
  for (const path of [
    '/shots/shop/desktop/opens/pays.png',
    '/shots/shop/mobile/../../../etc/passwd.png',
    '/shots/other/mobile/opens/pays.png',
  ])
    expect((await get(path)).status).toBe(404);
  await dispose();
});
