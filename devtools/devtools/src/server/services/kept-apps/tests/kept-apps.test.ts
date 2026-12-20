import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { Effect, SubscriptionRef } from 'effect';
import { cliPlatform } from '@kestack/cli-platform/fake';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { KeptApps } from '../contract/index.js';
import { keptAppsLayer } from '../real/index.js';

const [, folder] = cliPlatform;

describe('KeptApps', () => {
  let place: string;
  let recentFile: string;

  beforeEach(() => {
    place = mkdtempSync(join(tmpdir(), 'kept-apps-'));
    recentFile = join(place, 'recent-fake-apps.json');
  });
  afterEach(() => rmSync(place, { recursive: true, force: true }));

  const disk = () => SubscriptionRef.make(folder.initial);

  const using = <A>(
    state: SubscriptionRef.SubscriptionRef<typeof folder.initial>,
    use: (apps: KeptApps['Service']) => Effect.Effect<A>,
  ) =>
    Effect.flatMap(KeptApps, use).pipe(
      Effect.provide(keptAppsLayer(recentFile)),
      Effect.provide(folder.layer(state)),
    );

  it('gives back what it kept, the next time DevTools runs, and nothing before it kept any', () =>
    Effect.gen(function* () {
      const state = yield* disk();
      const kept = [{ id: 'shop', folder: '/code/shop', name: 'shop' }];
      expect(yield* using(state, ({ kept }) => kept)).toBeNull();
      yield* using(state, ({ keep }) => keep(kept));
      expect(yield* using(state, ({ kept }) => kept)).toEqual(kept);
    }).pipe(Effect.runPromise));

  it('keeps the Projects in a file of their own, and has none before it kept any', () =>
    Effect.gen(function* () {
      const state = yield* disk();
      const projects = [
        {
          id: 'kestack',
          folder: '/code/kestack',
          path: '/code/kestack',
          name: 'kestack',
        },
      ];
      const kept = [{ id: 'shop', folder: '/code/shop', name: 'shop' }];
      expect(yield* using(state, ({ projects }) => projects)).toBeNull();
      yield* using(state, ({ keep }) => keep(kept));
      yield* using(state, ({ keepProjects }) => keepProjects(projects));
      expect(yield* using(state, ({ projects }) => projects)).toEqual(projects);
      expect(yield* using(state, ({ kept }) => kept)).toEqual(kept);
    }).pipe(Effect.runPromise));

  it('reads the list of the DevTools before, or none from a file it cannot read', () =>
    Effect.gen(function* () {
      const state = yield* disk();
      const recent = [{ folder: '/one/apps/hybrid', name: 'hybrid' }];
      expect(yield* using(state, ({ recent }) => recent)).toEqual([]);
      writeFileSync(recentFile, JSON.stringify(recent));
      expect(yield* using(state, ({ recent }) => recent)).toEqual(recent);
      writeFileSync(recentFile, '{ broken');
      expect(yield* using(state, ({ recent }) => recent)).toEqual([]);
    }).pipe(Effect.runPromise));
});
