import { Cause, Effect, Stream } from 'effect';
import type { SelfOf, WorkersOf } from '@kestack/kabuki/types';
import { Cloud } from '../../../../../../../../services/cloud/contract/index.ts';
import { Frames } from '../../../../../../../../services/frames/contract/index.ts';
import { Pages } from '../../../../../../../../services/pages/contract/index.ts';
import {
  installedOf,
  movedFrom,
  type PageShape,
  versionsKeyOf,
} from './shared/index.ts';

const DOWNLOAD_WITHIN = '2 minutes';

const CHECK_WITHIN = '30 seconds';

const whyOf = (cause: Cause.Cause<{ readonly why: string }>) => {
  const failure = Cause.findErrorOption(cause);
  return failure._tag === 'Some' ? failure.value.why : 'It stopped.';
};

const downloading = (self: SelfOf<typeof PageShape>) =>
  Effect.gen(function* () {
    const { model } = yield* self.get;
    const pages = yield* Pages;
    return yield* pages.install(model);
  }).pipe(
    Effect.timeoutOrElse({
      duration: DOWNLOAD_WITHIN,
      orElse: () => Effect.fail({ why: 'Its page took too long to download.' }),
    }),
    Effect.matchCauseEffect({
      onSuccess: (kept) => self.send({ _tag: 'Downloaded', kept }),
      onFailure: (cause) =>
        self.send({ _tag: 'DownloadFailed', why: whyOf(cause) }),
    }),
  );

const onlineVersions = (account: string, plugin: string) =>
  Stream.unwrap(
    Effect.map(Cloud, (cloud) =>
      cloud.listing(account).pipe(
        Stream.map((listing) =>
          listing._tag === 'Listed'
            ? [
                ...new Set(
                  listing.computers.flatMap(({ online, plugins }) =>
                    online
                      ? plugins.flatMap(
                          ({ plugin: name, on, version, status }) =>
                            name === plugin &&
                            on &&
                            version &&
                            (status === null || status._tag === 'Ready')
                              ? [version]
                              : [],
                        )
                      : [],
                  ),
                ),
              ]
            : [],
        ),
        Stream.changesWith(
          (one, other) => versionsKeyOf(one) === versionsKeyOf(other),
        ),
      ),
    ),
  );

export const recoveringWorkers: WorkersOf<typeof PageShape, 'Recovering'> = {
  recover: {
    run: (self) =>
      Effect.gen(function* () {
        const { model } = yield* self.get;
        const kept = yield* Effect.flatMap(Pages, (pages) =>
          pages.kept(model.plugin),
        ).pipe(Effect.catchCause(() => Effect.succeed(null)));
        yield* self.send({ _tag: 'Recovered', kept });
      }),
  },
};

export const installingWorkers: WorkersOf<typeof PageShape, 'Installing'> = {
  install: { run: downloading },
};

export const updatingWorkers: WorkersOf<typeof PageShape, 'Updating'> = {
  update: { run: downloading },
};

export const checkingWorkers: WorkersOf<typeof PageShape, 'Checking'> = {
  check: {
    run: (self) =>
      Effect.gen(function* () {
        const { model } = yield* self.get;
        const pages = yield* Pages;
        return yield* pages.served(model);
      }).pipe(
        Effect.timeoutOrElse({
          duration: CHECK_WITHIN,
          orElse: () => Effect.fail({ why: 'Cloud took too long to answer.' }),
        }),
        Effect.matchCauseEffect({
          onSuccess: (served) => self.send({ _tag: 'Checked', served }),
          onFailure: (cause) =>
            self.send({ _tag: 'CheckFailed', why: whyOf(cause) }),
        }),
      ),
  },
};

export const installedWorkers: WorkersOf<typeof PageShape, 'Installed'> = {
  follow: {
    run: (self) =>
      Effect.gen(function* () {
        const { model, state } = yield* self.get;
        yield* onlineVersions(model.account, model.plugin).pipe(
          Stream.filter((versions) =>
            movedFrom(state.kept.version, versions, state.acted),
          ),
          Stream.take(1),
          Stream.runForEach((versions) =>
            self.send({
              _tag: 'VersionsMoved',
              versions: versionsKeyOf(versions),
            }),
          ),
        );
      }),
  },
};

export const workers: WorkersOf<typeof PageShape> = {
  mirror: {
    run: (self) =>
      Effect.gen(function* () {
        const { model } = yield* self.get;
        const frames = yield* Frames;
        yield* frames.showInstalled(
          model,
          Stream.unwrap(Effect.map(self.changes, Stream.fromQueue)).pipe(
            Stream.map(installedOf),
          ),
        );
      }),
  },
  asked: {
    run: (self) =>
      Effect.gen(function* () {
        const { model } = yield* self.get;
        const frames = yield* Frames;
        yield* frames
          .events(model)
          .pipe(
            Stream.runForEach((event) =>
              event._tag === 'CheckAsked' || event._tag === 'UpdateAsked'
                ? self.send({ _tag: event._tag })
                : Effect.void,
            ),
          );
      }),
  },
};
