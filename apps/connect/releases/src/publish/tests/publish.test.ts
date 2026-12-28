import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import {
  fileKey,
  memoryBucket,
  readHistory,
  readLatest,
  readRelease,
  writeHistory,
  writeLatest,
} from '../../bucket/index.ts';
import { publish, releaseBuilt } from '../publish.ts';
import type { Built } from '../index.ts';

const app = (id: string, server = `${id} server`): Built['apps'][number] => ({
  id,
  name: id,
  icon: 'list',
  description: `The ${id} app`,
  connect: 1,
  server,
  ui: `${id} ui`,
});

const built = (...apps: Built['apps']): Built => ({
  connect: { number: 1, launcher: 1, server: 'connect', ui: 'screens' },
  apps,
});

const { runPromise } = Effect;

const counting = (bucket: ReturnType<typeof memoryBucket>) => {
  const written: string[] = [];
  return {
    written,
    bucket: {
      ...bucket,
      put: (key, text, options) => {
        written.push(key);
        return bucket.put(key, text, options);
      },
    } satisfies ReturnType<typeof memoryBucket>,
  };
};

describe('publishing', () => {
  it('keeps each file under its hash, and one release that names them all', async () => {
    const bucket = memoryBucket();
    const hash = await runPromise(publish(bucket, built(app('todos'))));
    const release = await runPromise(readRelease(bucket, hash));
    const named = await runPromise(releaseBuilt(built(app('todos'))));
    expect(release).toEqual(named.release);
    const kept = await bucket.get(fileKey(release!.apps[0]!.server));
    expect(await kept?.text()).toBe('todos server');
  });

  it('is offered to nobody until it is the latest', async () => {
    const bucket = memoryBucket();
    const hash = await runPromise(publish(bucket, built()));
    expect(await runPromise(readLatest(bucket))).toBeNull();
    await runPromise(writeLatest(bucket, hash));
    expect(await runPromise(readLatest(bucket))).toBe(hash);
  });

  it('is kept in the history with its commit, once for each', async () => {
    const bucket = memoryBucket();
    const offer = (release: string, commit: string, hasUncommitted = false) =>
      runPromise(writeHistory(bucket, { release, commit, hasUncommitted }));
    expect(await runPromise(readHistory(bucket))).toEqual([]);
    await offer('one', 'a');
    await offer('one', 'a');
    await offer('one', 'b');
    await offer('two', 'b', true);
    await offer('one', 'a');
    const history = await runPromise(readHistory(bucket));
    expect(
      history.map(({ release, commit, hasUncommitted }) => [
        release,
        commit,
        hasUncommitted,
      ]),
    ).toEqual([
      ['one', 'a', false],
      ['one', 'b', false],
      ['two', 'b', true],
      ['one', 'a', false],
    ]);
    expect(Date.parse(history[0]!.offeredAt)).toBeGreaterThan(0);
  });

  it('sends only what changed, and nothing when nothing did', async () => {
    const { bucket, written } = counting(memoryBucket());
    const first = await runPromise(
      publish(bucket, built(app('todos'), app('library'))),
    );
    written.length = 0;
    const again = await runPromise(
      publish(bucket, built(app('library'), app('todos'))),
    );
    expect(again).toBe(first);
    expect(written).toEqual([]);
    const next = await runPromise(
      publish(bucket, built(app('todos', 'new'), app('library'))),
    );
    expect(next).not.toBe(first);
    expect(written).toHaveLength(2);
    expect(await runPromise(readRelease(bucket, first))).not.toBeNull();
  });

  it.each<[string, Built, string]>([
    ['a wrong id', built(app('../up')), 'an id is lowercase letters'],
    [
      'an id used twice',
      built(app('todos'), app('todos')),
      'more than one App package has this id',
    ],
    [
      'an App built for another Connect',
      built({ ...app('todos'), connect: 2 }),
      'it is built for Connect 2, and this is Connect 1',
    ],
  ])('refuses %s, and writes nothing', async (_, wrong, why) => {
    const { bucket, written } = counting(memoryBucket());
    await expect(runPromise(publish(bucket, wrong))).rejects.toThrow(why);
    expect(written).toEqual([]);
  });
});
