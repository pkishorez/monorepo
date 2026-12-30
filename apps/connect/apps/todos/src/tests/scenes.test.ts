import { join } from 'node:path';
import { expect, it } from 'vitest';
import { playEverything } from '@kestack/devtools-kabuki/fake-tests';
import { world } from '../world.ts';

it('plays every Scene and every Move', { timeout: 300_000 }, async () => {
  const { problems } = await playEverything(
    join(import.meta.dirname, '../../fake'),
    world,
  );
  expect(problems).toEqual([]);
});
