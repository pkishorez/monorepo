import { expect, it } from 'vitest';
import { readCheckout } from '../checkout.ts';
import { checkReleases } from '../index.ts';
import { readLive } from '../live.ts';

it('has a right release for every contract in this checkout', async () => {
  expect(checkReleases(await readLive(), readCheckout())).toEqual({
    problems: [],
    breaks: [],
  });
});
