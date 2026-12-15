import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { NodeServices } from '@effect/platform-node';
import { Effect } from 'effect';
import type { FileSystem, Path } from 'effect';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { makeReport, pictureAt, readSaved } from '../real/saved.js';

const none = { mobile: null, desktop: null };
const worked = { steps: [], failure: null };
const failed = { steps: [], failure: 'it did not hold' };
const named = (id: string) => ({ id, name: `Story ${id}`, depth: 0 });

describe('saved pictures', () => {
  let folder: string;
  beforeEach(() => {
    folder = mkdtempSync(path.join(tmpdir(), 'saved-'));
  });
  afterEach(() => rmSync(folder, { recursive: true, force: true }));

  const run = <A>(
    effect: Effect.Effect<A, never, FileSystem.FileSystem | Path.Path>,
  ) => Effect.runPromise(Effect.provide(effect, NodeServices.layer));

  const save = (file: string) => {
    const at = path.join(folder, file);
    mkdirSync(path.dirname(at), { recursive: true });
    writeFileSync(at, 'png');
  };

  it('finds pictures taken by the command, with no report beside them', async () => {
    save('mobile/opens.png');
    save('mobile/opens/signs-in.png');
    save('desktop/opens.png');
    const { url, stories } = await run(readSaved(folder));
    expect(url).toBeNull();
    expect(stories).toMatchObject([
      { id: 'opens', name: 'opens', depth: 0, runs: none },
      { id: 'opens/signs-in', name: 'signs in', depth: 1, runs: none },
    ]);
    expect(stories[1]?.takenAt).toEqual({
      mobile: expect.any(Number),
      desktop: null,
    });
  });

  it('holds nothing in a folder that is not there', async () => {
    expect(await run(readSaved(path.join(folder, 'none')))).toEqual({
      url: null,
      stories: [],
    });
  });

  it('keeps the other Stories and what they said when one is taken again', async () => {
    const write = (whole: boolean, ids: ReadonlyArray<string>, says: object) =>
      run(
        Effect.gen(function* () {
          const report = yield* makeReport(folder, 'http://localhost:1', whole);
          report.hear({ _tag: 'Listed', stories: ids.map(named) });
          for (const story of ids)
            report.hear({
              _tag: 'Missed',
              story,
              size: 'mobile',
              run: says as typeof worked,
            });
          yield* report.write;
        }),
      );
    await write(true, ['a', 'b'], worked);
    await write(false, ['b'], failed);
    const { url, stories } = await run(readSaved(folder));
    expect(url).toBe('http://localhost:1');
    expect(stories.map(({ id, runs }) => [id, runs.mobile])).toEqual([
      ['a', worked],
      ['b', failed],
    ]);
    await write(true, ['b'], worked);
    expect((await run(readSaved(folder))).stories.map(({ id }) => id)).toEqual([
      'b',
    ]);
  });

  it('keeps a phone’s failure when the desktop then works, and writes nothing unless the app answered', async () => {
    await run(
      Effect.gen(function* () {
        const report = yield* makeReport(folder, 'http://localhost:1', true);
        report.hear({ _tag: 'Listed', stories: [named('a')] });
        report.hear({
          _tag: 'Missed',
          story: 'a',
          size: 'mobile',
          run: failed,
        });
        report.hear({
          _tag: 'Taken',
          story: 'a',
          size: 'desktop',
          takenAt: 1,
          run: worked,
        });
        yield* report.write;
        const wrong = yield* makeReport(folder, 'http://localhost:2', true);
        yield* wrong.write;
      }),
    );
    const { url, stories } = await run(readSaved(folder));
    expect(url).toBe('http://localhost:1');
    expect(stories[0]?.runs).toEqual({ mobile: failed, desktop: worked });
  });

  it('serves no file outside the pictures', async () => {
    save('mobile/opens.png');
    save('secret.png');
    expect(await run(pictureAt(folder, 'mobile', 'opens'))).toBe(
      path.join(folder, 'mobile/opens.png'),
    );
    expect(await run(pictureAt(folder, 'mobile', '../secret'))).toBeNull();
    expect(await run(pictureAt(folder, 'mobile', 'gone'))).toBeNull();
  });
});
