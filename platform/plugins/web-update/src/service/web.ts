import type {
  PwaService,
  PwaStatus,
  WorkerVersion,
} from '@kestack/kabuki/pwa/types';
import { Effect, Option, Stream, SubscriptionRef } from 'effect';
import {
  Checked,
  UpdateError,
  UpdateStatus,
  type Version,
  type WebUpdateAvailable,
} from './updates.ts';

const versionFrom = (held: WorkerVersion): Version => ({
  id: held.buildId,
  builtAt: held.builtAt,
  downloadedAt: held.downloadedAt,
  files: held.files.map((file) => ({ path: file.url, bytes: file.bytes })),
  bytes: held.files.reduce((sum, file) => sum + file.bytes, 0),
});

const STOPPED = 'The new version stopped downloading.';

export const webUpdateOverPwa = (
  pwa: PwaService,
  running: string,
): Effect.Effect<WebUpdateAvailable> =>
  Effect.gen(function* () {
    const checking = yield* SubscriptionRef.make(false);

    const newVersion = (slot: 'waiting' | 'installing') =>
      Effect.map(
        pwa.versionOf(slot),
        Option.map((held) => held.buildId),
      );

    const downloaded = Effect.flatMap(
      newVersion('waiting'),
      Option.match({
        onNone: () =>
          Effect.fail(
            new UpdateError({ why: 'The new version did not answer.' }),
          ),
        onSome: (version) => Effect.succeed(Checked.Downloaded({ version })),
      }),
    );

    const found = (status: PwaStatus): Effect.Effect<Checked, UpdateError> => {
      switch (status._tag) {
        case 'UpdateReady':
        case 'Updating':
          return downloaded;
        case 'UpdateDownloading':
          return Effect.succeed(
            Checked.Downloading({ version: status.buildId }),
          );
        case 'UpdateFailed':
          return Effect.fail(new UpdateError({ why: STOPPED }));
        default:
          return Effect.map(newVersion('installing'), (version) =>
            Option.match(version, {
              onNone: () => Checked.Latest(),
              onSome: (version) => Checked.Downloading({ version }),
            }),
          );
      }
    };

    const check = SubscriptionRef.set(checking, true).pipe(
      Effect.andThen(pwa.checkForUpdate),
      Effect.ensuring(SubscriptionRef.set(checking, false)),
      Effect.andThen(SubscriptionRef.get(pwa.status)),
      Effect.flatMap(found),
    );

    const switchToNew = Effect.gen(function* () {
      const before = yield* SubscriptionRef.get(pwa.status);
      if (before._tag === 'Updating') return;
      if (before._tag !== 'UpdateReady') {
        return yield* new UpdateError({ why: 'No new version is downloaded.' });
      }
      yield* pwa.applyUpdate;
      const after = yield* SubscriptionRef.get(pwa.status);
      if (after._tag !== 'Updating') {
        return yield* new UpdateError({
          why: 'The new version did not take over.',
        });
      }
    });

    const statusOf = (
      status: PwaStatus,
      asking: boolean,
    ): Effect.Effect<UpdateStatus> => {
      switch (status._tag) {
        case 'UpdateDownloading':
          return Effect.succeed(
            UpdateStatus.Downloading({
              version: status.buildId,
              done: status.done,
              total: status.total,
            }),
          );
        case 'UpdateReady':
        case 'Updating':
          return Effect.map(newVersion('waiting'), (version) =>
            UpdateStatus.Downloaded({
              version: Option.getOrElse(version, () => 'new'),
            }),
          );
        case 'UpdateFailed':
          return Effect.succeed(UpdateStatus.Failed({ why: STOPPED }));
        default:
          return Effect.succeed(
            asking ? UpdateStatus.Checking() : UpdateStatus.Idle(),
          );
      }
    };

    const installed = SubscriptionRef.changes(pwa.status).pipe(
      Stream.filter((status) => status._tag !== 'Installing'),
      Stream.take(1),
      Stream.runDrain,
    );

    const current = Effect.map(
      Effect.andThen(installed, pwa.versionOf('active')),
      Option.match({
        onNone: (): Version => ({
          id: running,
          builtAt: null,
          downloadedAt: null,
          files: [],
          bytes: 0,
        }),
        onSome: versionFrom,
      }),
    );

    return {
      _tag: 'Available' as const,
      current,
      check,
      switchToNew,
      status: Stream.zipLatest(
        SubscriptionRef.changes(pwa.status),
        SubscriptionRef.changes(checking),
      ).pipe(
        Stream.mapEffect(([status, asking]) => statusOf(status, asking)),
        Stream.changes,
      ),
    };
  });
