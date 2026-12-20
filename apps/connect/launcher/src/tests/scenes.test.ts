import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { Scene } from '@kestack/kabuki/fake';
import { Launcher } from '../actor-launcher/index.ts';
import { world } from '../world.ts';

const input = {
  version: '1.0.0',
  environment: 'test',
  cloud: 'https://connect.test',
  launcher: 'http://127.0.0.1:1',
  key: 'the-key',
  pace: { check: 3_600_000, again: 50, restart: 200 },
};

describe('Launcher scenes', () => {
  for (const { id } of Scene.list(world))
    it(id, async () => {
      const report = await Effect.runPromise(
        Effect.scoped(
          Effect.flatMap(Scene.headless(Launcher, world, { input }), (stage) =>
            Scene.play(stage, id, { timeout: 4000 }),
          ),
        ),
      );
      expect(report.failure).toBeNull();
    });
});
