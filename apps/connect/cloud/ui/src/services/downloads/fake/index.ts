import { Effect, Layer, Schema, Stream, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import { Download } from '@kestack/plugin-downloads';
import { Downloads, DownloadsFailed } from '../contract/index.ts';

const State = Schema.Struct({
  files: Schema.Array(Download),
  held: Schema.Boolean,
  breaks: Schema.Boolean,
  isFull: Schema.Boolean,
});

type State = typeof State.Type;

const change = (to: Partial<State>, description: string) =>
  Fake.control(State, Schema.Struct({}).annotate({ description }), (_, state) =>
    SubscriptionRef.update(state, (now) => ({ ...now, ...to })),
  );

const contentAt = (url: string) => {
  const { origin, pathname } = new URL(url);
  return `What ${origin}${pathname} serves`;
};

const withFile = (now: State, file: Download): State => ({
  ...now,
  files: [...now.files.filter(({ id }) => id !== file.id), file],
});

const ended = (now: State, file: Download): State => {
  const size = contentAt(file.url).length;
  return withFile(
    now,
    now.breaks
      ? { ...file, status: { _tag: 'Failed', why: 'The file broke off' } }
      : {
          ...file,
          url: file.url.split('?')[0] ?? file.url,
          status: { _tag: 'Done', size },
        },
  );
};

export const downloads = Fake.make({
  name: 'downloads',
  state: State,
  initial: { files: [], held: false, breaks: false, isFull: false },
  controls: {
    HoldDownloads: change(
      { held: true },
      'Stops every download half way, until they are let go.',
    ),
    LetDownloadsGo: change(
      { held: false },
      'Lets every download held finish, and each new one at once.',
    ),
    BreakDownloads: change(
      { breaks: true },
      'Makes every download fail before its end.',
    ),
    MendDownloads: change({ breaks: false }, 'Lets downloads finish again.'),
    FillDevice: change(
      { isFull: true },
      'Makes this device one that can keep no more files.',
    ),
    EmptyDevice: change(
      { isFull: false },
      'Lets this device keep files again.',
    ),
  },
  layer: (state) =>
    Layer.effect(Downloads)(
      Effect.gen(function* () {
        const scope = yield* Effect.scope;
        const finish = (file: Download) =>
          Effect.andThen(
            Fake.until(state, ({ held }) => !held),
            SubscriptionRef.update(state, (now) =>
              now.files.some(
                ({ id, url, status }) =>
                  id === file.id &&
                  url === file.url &&
                  status._tag === 'Downloading',
              )
                ? ended(now, file)
                : now,
            ),
          );
        return {
          start: ({ id, url, title }) =>
            Effect.gen(function* () {
              const { files, isFull } = yield* SubscriptionRef.get(state);
              const kept = files.find((file) => file.id === id);
              if (kept?.status._tag === 'Done') return;
              if (kept?.status._tag === 'Downloading' && kept.url === url)
                return;
              if (isFull)
                return yield* new DownloadsFailed({
                  message: 'This device can’t keep files',
                });
              const total = contentAt(url).length;
              const file: Download = {
                id,
                url,
                title,
                status: {
                  _tag: 'Downloading',
                  done: Math.floor(total / 2),
                  total,
                },
              };
              yield* SubscriptionRef.update(state, (now) =>
                withFile(now, file),
              );
              yield* Effect.forkIn(finish(file), scope);
            }),
          remove: (id) =>
            SubscriptionRef.update(state, (now) => ({
              ...now,
              files: now.files.filter((file) => file.id !== id),
            })),
          list: Stream.map(
            SubscriptionRef.changes(state),
            ({ files }) => files,
          ),
          open: (id) =>
            Effect.flatMap(SubscriptionRef.get(state), ({ files }) => {
              const file = files.find((one) => one.id === id);
              return file?.status._tag === 'Done'
                ? Effect.succeed(
                    new Blob([contentAt(file.url)], { type: 'text/plain' }),
                  )
                : Effect.fail(
                    new DownloadsFailed({ message: 'It isn’t on this device' }),
                  );
            }),
        };
      }),
    ),
});
