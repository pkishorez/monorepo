import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { Effect } from 'effect';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { RecentApps } from '../contract/index.js';
import { recentAppsLayer } from '../real/index.js';

describe('RecentApps', () => {
  let folder: string;
  let file: string;

  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), 'recent-apps-'));
    file = join(folder, 'devtools', 'recent.json');
  });
  afterEach(() => rmSync(folder, { recursive: true, force: true }));

  const using = <A>(use: (apps: RecentApps['Service']) => Effect.Effect<A>) =>
    Effect.runPromise(
      Effect.flatMap(RecentApps, use).pipe(
        Effect.provide(recentAppsLayer(file)),
      ),
    );

  it('gives back what it kept, the next time DevTools runs', async () => {
    const recent = [{ folder: '/code/shop', name: 'shop' }];
    expect(await using(({ kept }) => kept)).toEqual([]);
    await using(({ keep }) => keep(recent));
    expect(await using(({ kept }) => kept)).toEqual(recent);
  });

  it('starts over from a file it cannot read', async () => {
    await using(({ keep }) => keep([]));
    writeFileSync(file, '{ broken');
    expect(await using(({ kept }) => kept)).toEqual([]);
  });
});
