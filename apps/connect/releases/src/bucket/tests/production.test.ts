import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import {
  fileKey,
  memoryBucket,
  publicBucket,
  readLatest,
  withFilesFrom,
  writeFiles,
  writeLatest,
} from '../index.ts';

const HERE = 'a'.repeat(64);
const THERE = 'b'.repeat(64);
const NOWHERE = 'c'.repeat(64);

const { runPromise } = Effect;

const twoBuckets = async () => {
  const own = memoryBucket();
  const production = memoryBucket();
  await runPromise(writeFiles(own, { [HERE]: 'mine' }));
  await runPromise(writeFiles(production, { [THERE]: 'theirs' }));
  await runPromise(writeLatest(production, THERE));
  const read = publicBucket('https://connect.test', async (url) => {
    const { pathname } = new URL(url);
    const found = await production.get(pathname.slice('/releases/'.length));
    return found === null
      ? new Response('Not found', { status: 404 })
      : new Response(found.body);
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

  it('never takes the latest of production for its own', async () => {
    const { own, read } = await twoBuckets();
    expect(await runPromise(readLatest(withFilesFrom(own, read)))).toBeNull();
    expect(await runPromise(readLatest(read))).toBe(THERE);
  });

  it('fails when production is broken, instead of saying it has no such file', async () => {
    const broken = publicBucket('https://connect.test', () =>
      Promise.resolve(new Response('', { status: 503 })),
    );
    await expect(broken.get(fileKey(THERE))).rejects.toThrow('answered 503');
  });
});
