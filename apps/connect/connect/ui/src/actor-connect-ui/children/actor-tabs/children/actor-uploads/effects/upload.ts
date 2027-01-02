import { Effect, Schedule, Stream } from 'effect';
import { PART_BYTES } from '@kestack/connect-contracts/connect-server/for-connect-ui';
import type { ChatFile } from '../../../../../../replica/index.ts';
import { ConnectServer } from '../../../../../../services/connect-server/contract/index.ts';
import { FileBytes } from '../../../capabilities/file-bytes/contract/index.ts';
import { there } from '../../../shared/index.ts';
import { LOST, oneFile } from './one-file.ts';
import type { Self } from './one-file.ts';

const IN_FLIGHT = 4;

const TRY_AGAIN = Schedule.spaced('2 seconds');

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

export const upload = (self: Self, fileId: string) =>
  Effect.gen(function* () {
    const { uploads } = yield* ConnectServer;
    const { read, arrived } = yield* FileBytes;
    const { file, which, change } = yield* oneFile(self, fileId);
    if (file === undefined) return;
    const bytes = yield* read(which);
    if (bytes === null) return yield* change({ problem: LOST });
    const at = self
      .until(({ props }) => there(props) !== null)
      .pipe(Effect.map(({ props }) => there(props)!));
    yield* sendFile(
      {
        uploads,
        at,
        arrived: (so) => change({ arrived: so }),
      },
      {
        fileId,
        name: file.name,
        mediaType: file.mediaType,
        bytes: file.bytes,
      },
      bytes,
    ).pipe(
      Effect.andThen(arrived(which)),
      Effect.andThen(change({ isThere: true })),
      Effect.catchTags({
        Unreadable: () => change({ problem: LOST }),
        AskRefused: ({ message }) =>
          change({ problem: { isLost: false, why: message } }),
      }),
    );
  }).pipe(Effect.retry(TRY_AGAIN), Effect.ignoreCause({ log: true }));
