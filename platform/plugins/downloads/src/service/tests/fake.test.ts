import { Effect, Exit, Option, Stream } from 'effect';
import type { Scope } from 'effect';
import { describe, expect, it } from 'vitest';
import { FakeWorld } from '@kestack/kabuki/fake';
import { Downloads } from '../service.ts';
import type { Download } from '../downloads.ts';
import { downloads } from '../fake.ts';

const video = {
  id: 'file:ada:one',
  url: 'https://ada-macbook.test/files/a.mp4?key=one',
  title: 'A video',
};

const seen = (tag: Download['status']['_tag']) =>
  Effect.flatMap(Downloads, ({ list }) =>
    list.pipe(
      Stream.map((all) => all.find(({ id }) => id === video.id)),
      Stream.filter((one) => one?.status._tag === tag),
      Stream.runHead,
      Effect.map(Option.getOrThrow),
      Effect.timeout('1 second'),
    ),
  );

describe('fake', () => {
  const run = <A, E>(
    checks: (
      press: (control: string) => Effect.Effect<unknown>,
    ) => Effect.Effect<A, E, Downloads | Scope.Scope>,
  ) => {
    const world = FakeWorld.make([downloads]);
    return Effect.runPromise(
      checks((control) =>
        Effect.orDie(world.control('downloads', control, {})),
      ).pipe(Effect.scoped, Effect.provide(world.layer)),
    );
  };

  it('downloads a file, opens it, and forgets it', () =>
    run(() =>
      Effect.gen(function* () {
        const { start, file: open, remove, list } = yield* Downloads;
        yield* start(video);
        const file = yield* seen('Done');
        expect(file?.url).not.toContain('key');
        const blob = yield* open(video.id);
        expect(file?.status).toEqual({ _tag: 'Done', size: blob.size });
        yield* remove(video.id);
        expect(yield* Stream.runHead(list)).toEqual(Option.some([]));
        expect(Exit.isFailure(yield* Effect.exit(open(video.id)))).toBe(true);
      }),
    ));

  it('carries on from another address while it is under way', () =>
    run((press) =>
      Effect.gen(function* () {
        const { start } = yield* Downloads;
        const url = 'https://moved.test/files/a.mp4?key=two';
        yield* press('HoldDownloads');
        yield* start(video);
        yield* seen('Downloading');
        yield* start({ ...video, url });
        expect((yield* seen('Downloading'))?.url).toBe(url);
        yield* press('LetDownloadsGo');
        expect((yield* seen('Done'))?.url).toBe(url.split('?')[0]);
      }),
    ));

  it('says why a file broke off, and starts it again when asked', () =>
    run((press) =>
      Effect.gen(function* () {
        const { start } = yield* Downloads;
        yield* press('BreakDownloads');
        yield* start(video);
        expect((yield* seen('Failed'))?.status).toEqual({
          _tag: 'Failed',
          why: 'The file broke off',
        });
        yield* press('MendDownloads');
        yield* start(video);
        yield* seen('Done');
      }),
    ));

  it('refuses a file this device cannot keep', () =>
    run((press) =>
      Effect.gen(function* () {
        yield* press('FillDevice');
        const tried = yield* Effect.exit((yield* Downloads).start(video));
        expect(Exit.isFailure(tried)).toBe(true);
      }),
    ));

  it('stops a file when it is paused, and goes on when it is resumed', () =>
    run((press) =>
      Effect.gen(function* () {
        const { start, pause, resume, read } = yield* Downloads;
        yield* press('HoldDownloads');
        yield* start(video);
        yield* pause(video.id);
        yield* press('LetDownloadsGo');
        yield* seen('Paused');
        expect(Exit.isFailure(yield* Effect.exit(read(video.id)))).toBe(true);
        yield* resume(video.id);
        yield* seen('Done');
        expect((yield* read(video.id)).byteLength).toBeGreaterThan(0);
      }),
    ));

  it('keeps a file this device refuses to delete', () =>
    run((press) =>
      Effect.gen(function* () {
        const { start, remove } = yield* Downloads;
        yield* start(video);
        yield* seen('Done');
        yield* press('BreakRemoving');
        expect(Exit.isFailure(yield* Effect.exit(remove(video.id)))).toBe(true);
        yield* seen('Done');
        yield* press('MendRemoving');
        yield* remove(video.id);
      }),
    ));
});
