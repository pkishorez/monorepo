import { describe, expect, it } from 'vitest';
import { Effect, Layer, Option, Stream, SubscriptionRef } from 'effect';
import {
  Files,
  type FilesAt,
  KeepFailed,
  type KeptFile,
  type ToKeep,
} from '@kestack/connect-plugin/ui';
import { Offline } from '../contract/index.ts';
import { layer } from '../real/index.ts';

const VIDEO = new Uint8Array(1000).fill(7);

type Ending = 'kept' | 'failed' | 'never';

const keeper = (ending: Ending = 'kept') => {
  const list = Effect.runSync(
    SubscriptionRef.make<ReadonlyArray<KeptFile>>([]),
  );
  const asked: Array<ToKeep> = [];
  const dropped: Array<string> = [];
  const shown = (file: KeptFile) =>
    SubscriptionRef.update(list, (now) => [
      ...now.filter((each) => each.key !== file.key),
      file,
    ]);
  const at: FilesAt = {
    directory: Effect.succeed(null),
    keep: (file) =>
      Effect.gen(function* () {
        asked.push(file);
        yield* shown({ _tag: 'Keeping', ...file, progress: 0.5 });
        if (ending === 'never') return;
        yield* Effect.forkDetach(
          shown(
            ending === 'kept'
              ? { _tag: 'Kept', key: file.key, title: file.title, size: 1000 }
              : {
                  _tag: 'Failed',
                  key: file.key,
                  title: file.title,
                  why: 'cut off',
                },
          ),
        );
      }),
    kept: SubscriptionRef.changes(list),
    get: (key) =>
      Effect.flatMap(SubscriptionRef.get(list), (now) =>
        now.some((each) => each.key === key && each._tag === 'Kept')
          ? Effect.succeed(new File([VIDEO], key))
          : Effect.fail(new KeepFailed({ why: 'This file is not kept here' })),
      ),
    drop: (key) =>
      Effect.andThen(
        Effect.sync(() => dropped.push(key)),
        SubscriptionRef.update(list, (now) =>
          now.filter((each) => each.key !== key),
        ),
      ),
    link: (path) => Effect.succeed(`https://door.example/link/${path}`),
  };
  return { at, asked, dropped, list };
};

const run = <A, E>(at: FilesAt, program: Effect.Effect<A, E, Offline>) =>
  Effect.runPromise(
    program.pipe(
      Effect.provide(layer),
      Effect.provide(Layer.succeed(Files, { at: () => at })),
    ),
  );

const copiesNow = Effect.flatMap(Offline, (offline) =>
  Stream.runHead(offline.copies('pc')).pipe(Effect.map(Option.getOrThrow)),
);

const keep = (key: string, url = '/c/pc/files/items/a%201.mp4') =>
  Effect.flatMap(Offline, (offline) =>
    offline.keep({ computer: 'pc', key, title: `Title ${key}`, url }),
  );

describe('offline copies kept through the kit', () => {
  it('keeps the file the video’s address names, and ends once it is kept', async () => {
    const { at, asked } = keeper();
    const copies = await run(at, Effect.andThen(keep('a:1'), copiesNow));
    expect(asked).toEqual([
      { key: 'a:1', title: 'Title a:1', path: 'items/a 1.mp4' },
    ]);
    expect(copies).toEqual([
      {
        key: 'a:1',
        title: 'Title a:1',
        state: 'kept',
        progress: 1,
        size: 1000,
      },
    ]);
  });

  it('shows a copy still on its way with its progress', async () => {
    const { at: busy } = keeper('never');
    const copies = await run(
      busy,
      Effect.andThen(
        Effect.forkDetach(keep('a:1')),
        Effect.andThen(Effect.sleep('5 millis'), copiesNow),
      ),
    );
    expect(copies).toEqual([
      {
        key: 'a:1',
        title: 'Title a:1',
        state: 'keeping',
        progress: 0.5,
        size: null,
      },
    ]);
  });

  it('fails with why when the copy fails, and leaves nothing shown', async () => {
    const { at, dropped } = keeper('failed');
    const [failed, copies] = await run(
      at,
      Effect.all([Effect.flip(keep('a:1')), copiesNow]),
    );
    expect(failed.why).toBe('cut off');
    expect(dropped).toEqual(['a:1']);
    expect(copies).toEqual([]);
  });

  it('streams a video by the link the kit gives its file, and refuses any other address', async () => {
    const { at } = keeper();
    const link = (url: string) =>
      run(
        at,
        Effect.flatMap(Offline, (offline) =>
          offline.link({ computer: 'pc', url }),
        ),
      );
    expect(await link('/c/pc/files/items/a%201.mp4')).toBe(
      'https://door.example/link/items/a 1.mp4',
    );
    const refused = await run(
      at,
      Effect.flip(
        Effect.flatMap(Offline, (offline) =>
          offline.link({ computer: 'pc', url: 'https://videos.example/a.mp4' }),
        ),
      ),
    );
    expect(refused.why).toBe('This video is not one of the library’s files');
  });

  it('refuses a video that has no file on its Computer', async () => {
    const { at, asked } = keeper();
    const failed = await run(at, Effect.flip(keep('a:1', '')));
    expect(failed.why).toBe('This video has no file on its Computer yet');
    expect(asked).toEqual([]);
  });

  it('opens and removes a kept copy', async () => {
    const { at, dropped } = keeper();
    const src = await run(
      at,
      keep('a:1').pipe(
        Effect.andThen(
          Effect.flatMap(Offline, (offline) =>
            offline.open({ computer: 'pc', key: 'a:1' }),
          ),
        ),
      ),
    );
    expect(src.startsWith('blob:')).toBe(true);
    await run(
      at,
      Effect.flatMap(Offline, (offline) =>
        offline.remove({ computer: 'pc', key: 'a:1' }),
      ),
    );
    expect(dropped).toEqual(['a:1']);
  });
});
