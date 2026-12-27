import { Fake } from '@kestack/kabuki/fake';
import { Effect, Layer, Schema, Stream, SubscriptionRef } from 'effect';
import {
  Download,
  DownloadsError,
  type DownloadsService,
} from './downloads.ts';
import { Downloads } from './service.ts';

const State = Schema.Struct({
  files: Schema.Array(Download),
  held: Schema.Boolean,
  breaks: Schema.Boolean,
  isFull: Schema.Boolean,
  isStuck: Schema.Boolean,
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

const ended = (now: State, file: Download): State =>
  withFile(
    now,
    now.breaks
      ? { ...file, status: { _tag: 'Failed', why: 'The file broke off' } }
      : {
          ...file,
          url: file.url.split('?')[0] ?? file.url,
          status: { _tag: 'Done', size: contentAt(file.url).length },
        },
  );

const halfWay = (url: string) => {
  const total = contentAt(url).length;
  return { done: Math.floor(total / 2), total };
};

const isUnderWay = (now: State, { id, url }: Download) =>
  now.files.some(
    (file) =>
      file.id === id && file.url === url && file.status._tag === 'Downloading',
  );

const failed = (why: string) => new DownloadsError({ reason: 'Failed', why });

export const downloads = Fake.make({
  name: 'downloads',
  state: State,
  initial: {
    files: [],
    held: false,
    breaks: false,
    isFull: false,
    isStuck: false,
  },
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
    BreakRemoving: change(
      { isStuck: true },
      'Makes this device refuse to delete files.',
    ),
    MendRemoving: change(
      { isStuck: false },
      'Lets this device delete files again.',
    ),
  },
  layer: (state) =>
    Layer.effect(Downloads)(
      Effect.gen(function* () {
        const scope = yield* Effect.scope;
        const found = (id: string) =>
          Effect.flatMap(SubscriptionRef.get(state), ({ files }) => {
            const file = files.find((one) => one.id === id);
            return file === undefined
              ? Effect.fail(
                  new DownloadsError({
                    reason: 'NotFound',
                    why: `There is no download "${id}".`,
                  }),
                )
              : Effect.succeed(file);
          });
        const content = (id: string) =>
          Effect.flatMap(found(id), ({ status, url }) =>
            status._tag === 'Done'
              ? Effect.succeed(contentAt(url))
              : Effect.fail(
                  new DownloadsError({
                    reason: 'NotDone',
                    why: `"${id}" is not downloaded yet.`,
                  }),
                ),
          );
        const finish = (file: Download) =>
          Effect.andThen(
            Fake.until(state, ({ held }) => !held),
            SubscriptionRef.update(state, (now) =>
              isUnderWay(now, file) ? ended(now, file) : now,
            ),
          );
        const goOn = ({ id, url, title }: Omit<Download, 'status'>) =>
          Effect.gen(function* () {
            const file: Download = {
              id,
              url,
              title,
              status: { _tag: 'Downloading', ...halfWay(url) },
            };
            yield* SubscriptionRef.update(state, (now) => withFile(now, file));
            yield* Effect.forkIn(finish(file), scope);
          });
        return {
          support: { _tag: 'WhileOpen', reason: 'Browser' },
          start: ({ id, url, title = id }) =>
            Effect.gen(function* () {
              const { files, isFull } = yield* SubscriptionRef.get(state);
              const kept = files.find((file) => file.id === id);
              if (kept?.status._tag === 'Done') return;
              if (kept?.status._tag === 'Downloading' && kept.url === url)
                return;
              if (isFull) return yield* failed('This device can’t keep files');
              yield* goOn({ id, url, title });
            }),
          pause: (id) =>
            Effect.flatMap(found(id), (file) =>
              file.status._tag === 'Downloading'
                ? SubscriptionRef.update(state, (now) =>
                    withFile(now, {
                      ...file,
                      status: { _tag: 'Paused', ...halfWay(file.url) },
                    }),
                  )
                : Effect.void,
            ),
          resume: (id) =>
            Effect.flatMap(found(id), (file) =>
              file.status._tag === 'Paused' || file.status._tag === 'Failed'
                ? goOn(file)
                : Effect.void,
            ),
          remove: (id) =>
            Effect.flatMap(SubscriptionRef.get(state), ({ isStuck }) =>
              isStuck
                ? failed('This device did not delete it')
                : SubscriptionRef.update(state, (now) => ({
                    ...now,
                    files: now.files.filter((file) => file.id !== id),
                  })),
            ),
          list: Stream.map(
            SubscriptionRef.changes(state),
            ({ files }) => files,
          ),
          url: (id) =>
            Effect.map(
              content(id),
              (text) => `data:text/plain,${encodeURIComponent(text)}`,
            ),
          file: (id) =>
            Effect.map(
              content(id),
              (text) => new Blob([text], { type: 'text/plain' }),
            ),
          read: (id) =>
            Effect.map(content(id), (text) => new TextEncoder().encode(text)),
        } satisfies DownloadsService;
      }),
    ),
});
