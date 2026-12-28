import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import {
  fileKey,
  memoryBucket,
  publicBucket,
  readHistory,
  readLatest,
  readReleasedAt,
  withFilesFrom,
  writeFiles,
  writeHistory,
  writeLatest,
} from '../index.ts';

const HERE = 'a'.repeat(64);
const THERE = 'b'.repeat(64);
const NOWHERE = 'c'.repeat(64);

const EARLIER = '2026-01-05T09:00:00.000Z';
const LATER = '2026-02-05T09:00:00.000Z';

const { runPromise } = Effect;

const twoBuckets = async () => {
  const own = memoryBucket(() => new Date(EARLIER));
  const production = memoryBucket(() => new Date(LATER));
  await runPromise(writeFiles(own, { [HERE]: 'mine' }));
  await runPromise(writeFiles(production, { [THERE]: 'theirs' }));
  await runPromise(writeLatest(production, THERE));
  await runPromise(
    writeHistory(production, {
      release: THERE,
      commit: 'theirs',
      hasUncommitted: false,
    }),
  );
  const read = publicBucket('https://connect.test', async (url, init) => {
    const { pathname } = new URL(url);
    const found = await production.get(pathname.slice('/releases/'.length));
    return found === null
      ? new Response('Not found', { status: 404 })
      : new Response(init?.method === 'HEAD' ? null : found.body, {
          headers: { 'last-modified': found.uploaded!.toUTCString() },
        });
  });
  return { own, read };
};

describe('a preview', () => {
  it('reads a file it lacks from production, and copies nothing', async () => {
    const { own, read } = await twoBuckets();
    const bucket = withFilesFrom(own, read);
    const textOf = async (sha256: string) =>
      (await bucket.get(fileKey(sha256)))?.text();
    expect(await textOf(HERE)).toBe('mine');
    expect(await textOf(THERE)).toBe('theirs');
    expect(await textOf(NOWHERE)).toBeUndefined();
    expect(await own.get(fileKey(THERE))).toBeNull();
  });

  it('never takes the latest or the history of production for its own', async () => {
    const { own, read } = await twoBuckets();
    expect(await runPromise(readLatest(withFilesFrom(own, read)))).toBeNull();
    expect(await runPromise(readLatest(read))).toBe(THERE);
    expect(await runPromise(readHistory(withFilesFrom(own, read)))).toEqual([]);
    expect(await runPromise(readHistory(read))).toHaveLength(1);
  });

  it('fails when production is broken, instead of saying it has no such file', async () => {
    const broken = publicBucket('https://connect.test', () =>
      Promise.resolve(new Response('', { status: 503 })),
    );
    await expect(broken.get(fileKey(THERE))).rejects.toThrow('answered 503');
  });

  it('was released when the last of its files was, wherever that is', async () => {
    const { own, read } = await twoBuckets();
    const releasedAt = (server: string, ui: string) =>
      runPromise(readReleasedAt(withFilesFrom(own, read), { server, ui }));
    expect(await releasedAt(HERE, HERE)).toBe(EARLIER);
    expect(await releasedAt(HERE, THERE)).toBe(LATER);
  });

  it('has no day of release when a file is missing, says no day, or cannot be asked for', async () => {
    const build = { server: THERE, ui: THERE };
    const dayWhen = (answer: () => Response) =>
      runPromise(
        readReleasedAt(
          publicBucket('https://connect.test', () => Promise.resolve(answer())),
          build,
        ),
      );
    expect(await dayWhen(() => new Response('', { status: 404 }))).toBeNull();
    expect(await dayWhen(() => new Response(''))).toBeNull();
    expect(await dayWhen(() => new Response('', { status: 503 }))).toBeNull();
  });
});
