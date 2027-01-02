import { Clock, Effect, Schedule, Stream } from 'effect';
import { PART_BYTES } from '@kestack/connect-contracts/connect-server/for-connect-ui';
import { UploadProgress } from '../../../../../../replica/index.ts';
import type { ChatFile } from '../../../../../../replica/index.ts';
import { ConnectServer } from '../../../../../../services/connect-server/contract/index.ts';
import { FileBytes } from '../../../capabilities/file-bytes/contract/index.ts';
import { onComputer } from '../../../shared/index.ts';
import { chatFile, lost, oneFile, reached } from './one-file.ts';
import type { Self } from './one-file.ts';

const IN_FLIGHT = 4;

const TRY_AGAIN = Schedule.spaced('1 second');

type Uploads = ConnectServer['Service']['uploads'];

type At = Parameters<Uploads['open']>[0];

export const partOf = (bytes: Blob, at: number) =>
  Effect.tryPromise({
    try: async () =>
      new Uint8Array(await bytes.slice(at, at + PART_BYTES).arrayBuffer()),
    catch: () => ({ _tag: 'Unreadable' }) as const,
  });

export const sendFile = <E, R, E2, R2>(
  {
    uploads,
    at,
    arrived,
  }: {
    readonly uploads: Pick<Uploads, 'open' | 'part'>;
    readonly at: Effect.Effect<At, E, R>;
    readonly arrived: (bytes: number) => Effect.Effect<void, E2, R2>;
  },
  file: ChatFile,
  bytes: Blob,
) =>
  Effect.gen(function* () {
    const to = yield* at;
    const from = yield* uploads.open(to, file);
    yield* arrived(from);
    yield* Stream.range(
      0,
      Math.ceil((file.bytes - from) / PART_BYTES) - 1,
    ).pipe(
      Stream.map((part) => from + part * PART_BYTES),
      Stream.mapEffect((place) =>
        Effect.map(partOf(bytes, place), (data) => ({ at: place, data })),
      ),
      Stream.mapEffect(
        (part) => uploads.part(to, { fileId: file.fileId, ...part }),
        { concurrency: IN_FLIGHT },
      ),
      Stream.runForEach(arrived),
    );
  }).pipe(
    Effect.retry({
      while: (error) =>
        isTagged(error, 'PartNotNext') ||
        isTagged(error, 'ConnectServerUnreachable'),
      schedule: TRY_AGAIN,
    }),
  );

const isTagged = (error: unknown, tag: string) =>
  typeof error === 'object' &&
  error !== null &&
  '_tag' in error &&
  error._tag === tag;

const SAVED_EVERY_MS = 500;

const NOT_SAVED = {
  fix: 'TryAgain',
  why: 'It is there, but this device could not save that. Make room on it.',
} as const;

const untilSaved = <A, E, R>(change: Effect.Effect<A, E, R>) =>
  Effect.retry(change, Schedule.spaced('5 seconds'));

const saysHowFar = (at: ReturnType<typeof onComputer>, fileId: string) => {
  let savedAt = -SAVED_EVERY_MS;
  return (arrived: number) =>
    Effect.gen(function* () {
      const now = yield* Clock.currentTimeMillis;
      if (now - savedAt < SAVED_EVERY_MS) return;
      savedAt = now;
      yield* Effect.ignore(
        UploadProgress.effect.upsert(at, [{ fileId, arrived }]),
      );
    });
};

export const upload = (self: Self, fileId: string) =>
  Effect.gen(function* () {
    const { uploads } = yield* ConnectServer;
    const { read, arrived } = yield* FileBytes;
    const { file, which, change } = yield* oneFile(self, fileId);
    if (file === undefined) return;
    const bytes = yield* Effect.retry(read(which), TRY_AGAIN);
    if (bytes?.size !== file.bytes)
      return yield* untilSaved(change({ problem: lost(file) }));
    const computer = onComputer((yield* self.get).props);
    yield* sendFile(
      {
        uploads,
        at: reached(self),
        arrived: saysHowFar(computer, fileId),
      },
      chatFile(file),
      bytes,
    ).pipe(
      Effect.andThen(arrived(which)),
      Effect.andThen(
        untilSaved(
          Effect.catch(change({ isThere: true }), () =>
            change({ problem: NOT_SAVED, picture: null }),
          ),
        ),
      ),
      Effect.andThen(
        Effect.ignore(UploadProgress.effect.remove(computer, [fileId])),
      ),
      Effect.catchTags({
        Unreadable: () => untilSaved(change({ problem: lost(file) })),
        AskRefused: ({ message }) =>
          untilSaved(change({ problem: { fix: 'TryAgain', why: message } })),
      }),
    );
  }).pipe(Effect.ignoreCause({ log: true }));
