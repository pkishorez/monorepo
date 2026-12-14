import { Effect, SubscriptionRef } from 'effect';
import { type Keeper, KeepFailed, type KeptFile } from './shared/index.js';

const FAKE_SIZE = 48_000;

export const memoryKeeper = (computer: string): Keeper => {
  const list = Effect.runSync(
    SubscriptionRef.make<ReadonlyArray<KeptFile>>([]),
  );
  const shown = (file: KeptFile) =>
    SubscriptionRef.update(list, (now) => [
      ...now.filter((each) => each.key !== file.key),
      file,
    ]);
  return {
    keep: ({ key, title, path }) =>
      path === ''
        ? Effect.fail(new KeepFailed({ why: 'Nothing to keep' }))
        : Effect.gen(function* () {
            yield* shown({ _tag: 'Keeping', key, title, progress: 0.5 });
            yield* Effect.forkDetach(
              Effect.andThen(
                Effect.sleep('20 millis'),
                shown({ _tag: 'Kept', key, title, size: FAKE_SIZE }),
              ),
            );
          }),
    kept: SubscriptionRef.changes(list),
    get: (key) =>
      Effect.flatMap(SubscriptionRef.get(list), (now) =>
        now.some((each) => each.key === key && each._tag === 'Kept')
          ? Effect.succeed(
              new File([new Uint8Array(FAKE_SIZE)], key, { type: 'video/mp4' }),
            )
          : Effect.fail(new KeepFailed({ why: 'This file is not kept here' })),
      ),
    drop: (key) =>
      SubscriptionRef.update(list, (now) =>
        now.filter((each) => each.key !== key),
      ),
    link: (path) =>
      Effect.succeed(`fake-files://${computer}/${encodeURI(path)}`),
  };
};
