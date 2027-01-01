import { Effect } from 'effect';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Favourite } from '@kestack/connect-contracts/cloud-server/for-connect-ui';
import { app, built, freshCloud } from '../../../tests/fixture.ts';
import { Releases } from '../../releases/contract/index.ts';
import { Favourites } from '../contract/index.ts';

const OPUS: Favourite = {
  computerId: 'macbook',
  agentId: 'claude',
  kind: 'Claude',
  model: 'opus',
  effort: 'high',
  speed: null,
  webSearch: null,
  seenAs: { agent: 'Claude', model: 'Opus' },
};

const SONNET: Favourite = {
  ...OPUS,
  model: 'sonnet',
  seenAs: { agent: 'Claude', model: 'Sonnet' },
};

describe('the favourites of an account', () => {
  let cloud = freshCloud();
  beforeEach(() => {
    cloud = freshCloud();
  });
  const asked = <A, E>(
    work: (it: Favourites['Service']) => Effect.Effect<A, E>,
  ) => cloud.run(Effect.flatMap(Favourites, work));
  const list = (user = 'ada') => asked(({ list }) => list(user));
  const add = (favourite: Favourite) =>
    asked(({ add }) => add('ada', favourite));

  it('are none at first, then those added, in order, and no one else’s', async () => {
    expect(await list()).toEqual([]);
    await add(OPUS);
    await add(SONNET);
    expect(await list()).toEqual([OPUS, SONNET]);
    expect(await list('grace')).toEqual([]);
  });

  it('hold one setup once, whatever it was seen as', async () => {
    await add(OPUS);
    await add({ ...OPUS, seenAs: { agent: 'Claude Work', model: 'Opus 5' } });
    expect(await list()).toEqual([OPUS]);
  });

  it('lose only the setup that is removed', async () => {
    await add(OPUS);
    await add(SONNET);
    await asked(({ remove }) => remove('ada', OPUS));
    expect(await list()).toEqual([SONNET]);
  });

  it('keep both of two added at once', async () => {
    await Promise.all([add(OPUS), add(SONNET)]);
    expect(await list()).toHaveLength(2);
  });

  it('say when no more fit, and keep what was there', async () => {
    for (let count = 0; count < 50; count += 1)
      await add({ ...OPUS, model: `${count}` });
    const refusal = await asked(({ add }) => Effect.flip(add('ada', OPUS)));
    expect(refusal._tag).toBe('TooManyFavourites');
    expect(await list()).toHaveLength(50);
  });

  it('stay when the account joins a release after them', async () => {
    await cloud.offer(built('1', app('todos')));
    await add(OPUS);
    await cloud.run(Effect.flatMap(Releases, ({ join }) => join('ada')));
    expect(await list()).toEqual([OPUS]);
  });
});
