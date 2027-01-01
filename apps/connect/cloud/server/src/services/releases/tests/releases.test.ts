import { Effect } from 'effect';
import { beforeEach, describe, expect, it } from 'vitest';
import { releaseBuilt } from '@kestack/connect-releases';
import type { Bucket } from '@kestack/connect-releases';
import { app, built, freshCloud } from '../../../tests/fixture.ts';
import { Releases } from '../contract/index.ts';

const OLD = built('1', app('todos'));
const NEW = built('2', app('todos', '2'), app('notes'));

const NEWER = built('3', app('todos', '3'));

const [
  { release: OLD_RELEASE },
  { release: NEW_RELEASE },
  { release: NEWER_RELEASE },
] = await Effect.runPromise(
  Effect.all([releaseBuilt(OLD), releaseBuilt(NEW), releaseBuilt(NEWER)]),
);

const releasesIn = (cloud: ReturnType<typeof freshCloud>) => {
  const asked = <A>(work: (it: Releases['Service']) => Effect.Effect<A>) =>
    cloud.run(Effect.flatMap(Releases, work));
  return {
    join: () => asked(({ join }) => join('ada')),
    current: () => asked(({ current }) => current('ada')),
    latest: () => asked(({ latest }) => latest),
    update: () => asked(({ updateConnect }) => updateConnect('ada')),
    updateApp: () =>
      asked(({ updateApp }) => Effect.orDie(updateApp('ada', 'todos'))),
    appsOf: () => asked(({ appsOf }) => appsOf('ada', ['todos'])),
  };
};

describe('the release an account is on', () => {
  let cloud = freshCloud();
  let releases = releasesIn(cloud);
  beforeEach(async () => {
    cloud = freshCloud();
    releases = releasesIn(cloud);
    await cloud.offer(OLD);
  });

  it('is none until it joins, then the latest, and stays until the User updates', async () => {
    expect(await releases.current()).toBeNull();
    expect(await releases.join()).toEqual(OLD_RELEASE);
    await cloud.offer(NEW);
    expect(await releases.current()).toEqual(OLD_RELEASE);
    expect(await releases.latest()).toEqual(NEW_RELEASE);
    await releases.update();
    expect(await releases.current()).toEqual(NEW_RELEASE);
  });

  it('moves every App with Connect, also one updated by itself before', async () => {
    await releases.join();
    await cloud.offer(NEW);
    await releases.updateApp();
    await cloud.offer(NEWER);
    await releases.update();
    expect(await releases.appsOf()).toEqual(NEWER_RELEASE.apps);
  });

  it('is one, though two computers join at once', async () => {
    const both = await Promise.all([releases.join(), releases.join()]);
    expect(both[0]).toEqual(both[1]);
  });

  it('can be the latest at once, for an account that updates before anything else', async () => {
    await releases.update();
    expect(await releases.current()).toEqual(OLD_RELEASE);
  });
});

describe('a preview', () => {
  const previewOf = async (production: Bucket) => {
    const cloud = freshCloud(production);
    await cloud.offer(NEW);
    return releasesIn(cloud);
  };

  it("starts an account on production's release, and offers its own", async () => {
    const production = freshCloud();
    await production.offer(OLD);
    const { join, current, latest, update } = await previewOf(
      production.bucket,
    );
    expect(await join()).toEqual(OLD_RELEASE);
    expect(await latest()).toEqual(NEW_RELEASE);
    await update();
    expect(await current()).toEqual(NEW_RELEASE);
  });

  it.each<[string, Bucket]>([
    ['has no release yet', freshCloud().bucket],
    [
      'does not answer',
      {
        get: () => Promise.reject(new Error('No such address')),
        head: () => Promise.reject(new Error('No such address')),
      },
    ],
  ])('starts on its own when production %s', async (_, production) => {
    const { join } = await previewOf(production);
    expect(await join()).toEqual(NEW_RELEASE);
  });
});
