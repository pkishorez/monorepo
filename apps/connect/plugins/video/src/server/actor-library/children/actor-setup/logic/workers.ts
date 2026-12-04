import { Effect, Stream } from 'effect';
import { Plugin } from '@kestack/connect-plugin';
import type { SelfOf, WorkersOf } from '@kestack/kabuki/types';
import type {
  SetupStatus,
  SetupStepName,
} from '../../../../../contract/index.ts';
import { Claude } from '../../../../services/claude/contract/index.ts';
import { Media } from '../../../../services/media/contract/index.ts';
import type { Missing } from '../../../../services/programs/contract/index.ts';
import {
  type Fetched,
  Speech,
} from '../../../../services/speech/contract/index.ts';
import { YouTube } from '../../../../services/youtube/contract/index.ts';
import { Library } from '../../../capabilities/library/contract/index.ts';
import {
  DONE,
  lineOf,
  READY_LINE,
  type SetupLine,
  setupOf,
  type SetupShape,
} from './shared/index.ts';

type Self = SelfOf<typeof SetupShape>;

const megabytes = (bytes: number) => `${(bytes / 1e6).toFixed(1)} MB`;

const detailOf = ({ done, total }: Fetched) =>
  total === null
    ? `${megabytes(done)} downloaded`
    : `${megabytes(done)} of ${megabytes(total)}`;

const percentOf = ({ done, total }: Fetched) =>
  total === null || total <= 0
    ? null
    : Math.min(100, Math.floor((done / total) * 100));

const statusOf = (check: Effect.Effect<void, Missing>) =>
  check.pipe(
    Effect.as(DONE),
    Effect.catch(
      ({ message, instruction, command }): Effect.Effect<SetupStatus> =>
        Effect.succeed({ _tag: 'Blocked', message, instruction, command }),
    ),
  );

const cookiesStatus = Effect.gen(function* () {
  const { configured, file, browsers } = yield* (yield* YouTube).cookies;
  const status: SetupStatus = configured
    ? { _tag: 'Done', detail: file }
    : {
        _tag: 'Warning',
        message:
          "yt-dlp does not use your browser's cookies, so YouTube may refuse some downloads as a bot. Let it use a browser you are signed in to YouTube with.",
        browsers,
      };
  return status;
});

const checked = (self: Self, name: SetupStepName, status: SetupStatus) =>
  self.send({ _tag: 'StepChecked', name, status });

const fetched = (
  self: Self,
  name: SetupStepName,
  installed: Effect.Effect<boolean>,
  install: (
    progress: (fetched: Fetched) => Effect.Effect<void>,
  ) => Effect.Effect<void, { readonly message: string }>,
) =>
  Effect.gen(function* () {
    if (yield* installed) return yield* checked(self, name, DONE);
    yield* checked(self, name, {
      _tag: 'Running',
      percent: 0,
      detail: 'starting',
    });
    let shown = -1;
    const result = yield* install((now) => {
      const percent = percentOf(now);
      if (percent !== null && percent === shown) return Effect.void;
      shown = percent ?? shown;
      return checked(self, name, {
        _tag: 'Running',
        percent,
        detail: detailOf(now),
      });
    }).pipe(Effect.result);
    yield* checked(
      self,
      name,
      result._tag === 'Success'
        ? DONE
        : {
            _tag: 'Blocked',
            message: result.failure.message,
            instruction:
              'Check that this computer is online and has room on its disk, then retry.',
            command: null,
          },
    );
  });

const check = (self: Self) =>
  Effect.gen(function* () {
    const media = yield* Media;
    const youtube = yield* YouTube;
    const claude = yield* Claude;
    const speech = yield* Speech;
    const programs: ReadonlyArray<
      readonly [SetupStepName, Effect.Effect<void, Missing>]
    > = [
      ['ffmpeg', media.ready('ffmpeg')],
      ['ffprobe', media.ready('ffprobe')],
      ['yt-dlp', youtube.ready],
      ['claude', claude.ready],
    ];
    yield* Effect.forEach(
      programs,
      ([name, ready]) =>
        Effect.flatMap(statusOf(ready), (status) =>
          checked(self, name, status),
        ),
      { concurrency: 'unbounded' },
    );
    yield* Effect.flatMap(cookiesStatus, (status) =>
      checked(self, 'cookies', status),
    );
    yield* fetched(
      self,
      'speech-runtime',
      speech.runtimeInstalled,
      speech.installRuntime,
    );
    yield* fetched(
      self,
      'speech-model',
      speech.modelInstalled,
      speech.installModel,
    );
    yield* self.send({ _tag: 'Checked' });
  });

const hold = Effect.gen(function* () {
  const library = yield* Library;
  yield* Stream.runForEach(library.queue, (ids) =>
    Effect.forEach(ids, (id) =>
      library.update(id, (video) =>
        video.waiting === 'setup'
          ? null
          : {
              state: 'queued',
              waiting: 'setup',
              latest: 'Waiting for Setup to finish',
            },
      ),
    ),
  );
});

export const workers: WorkersOf<typeof SetupShape> = {
  say: {
    run: (self) =>
      self.changes.pipe(
        Stream.map(({ state, model }) =>
          lineOf(setupOf(state._tag, model.steps)),
        ),
        Stream.filter((line): line is SetupLine => line !== null),
        Stream.changesWith((a, b) => a.text === b.text && a.kind === b.kind),
        Stream.dropWhile(({ text }) => text === READY_LINE),
        Stream.runForEach(({ text, kind }) => Plugin.status(text, kind)),
      ),
  },
  hold: {
    while: ({ state }) => state._tag !== 'Ready',
    run: () => hold,
  },
  retry: {
    while: ({ props, model }) => props.retry > model.retried,
    run: (self) =>
      Effect.flatMap(self.get, ({ props }) =>
        self.send({ _tag: 'Retried', n: props.retry }),
      ),
  },
  cookies: {
    while: ({ props, model }) => props.cookies > model.cookies.n,
    run: (self) =>
      Effect.gen(function* () {
        const { props } = yield* self.get;
        const youtube = yield* YouTube;
        const refused =
          props.browser === null
            ? null
            : yield* youtube.useCookies(props.browser).pipe(
                Effect.as(null),
                Effect.catch(({ message }) => Effect.succeed(message)),
              );
        const status = yield* cookiesStatus;
        yield* self.send({
          _tag: 'CookiesChecked',
          status,
          cookies: { n: props.cookies, refused },
        });
      }),
  },
};

export const checkingWorkers: WorkersOf<typeof SetupShape, 'Checking'> = {
  check: { run: check },
};
