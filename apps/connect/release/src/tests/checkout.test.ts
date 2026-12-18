import { expect, it } from 'vitest';
import manifest from '@kestack/connect-contracts/package.json' with { type: 'json' };
import { check } from '../check.ts';
import { contracts } from '../contracts.ts';
import { readLive } from '../live.ts';

it('has a release for every change since production', async () => {
  expect(check(await readLive(), contracts)).toEqual([]);
}, 40_000);

it('releases every contract', () => {
  expect(Object.keys(contracts).map((name) => `./${name}`)).toEqual(
    Object.keys(manifest.exports).filter((name) => name !== './package.json'),
  );
});
