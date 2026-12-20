import { pwaClient, pwaVersion } from '@kestack/kabuki/pwa';
import type {
  PwaService,
  PwaStatus,
  WorkerVersion,
} from '@kestack/kabuki/pwa/types';
import {
  Effect,
  Exit,
  Layer,
  Option,
  Schema,
  Stream,
  SubscriptionRef,
} from 'effect';
import { AppUpdate, pluginsFit } from '../app-update/index.ts';
import { AppManifest, MANIFEST_PATH } from './manifest.ts';
import {
  Checked,
  UpdateError,
  Updates,
  UpdateStatus,
  type Version,
} from './updates.ts';

const versionFrom = (held: WorkerVersion): Version => ({
  id: held.buildId,
  builtAt: held.builtAt,
  downloadedAt: held.downloadedAt,
  files: held.files.map((file) => ({ path: file.url, bytes: file.bytes })),
  bytes: held.files.reduce((sum, file) => sum + file.bytes, 0),
});

const STOPPED = 'The new version stopped downloading.';

type Held = Extract<Checked, { _tag: 'StoreUpdate' | 'NeedsNewerApp' }>;

const heldStatus = (held: Held): UpdateStatus =>
  held._tag === 'StoreUpdate'
    ? UpdateStatus.StoreUpdate({ version: held.version })
    : UpdateStatus.NeedsNewerApp({ version: held.version });

/** The manifest the site serves now, or none when it cannot be read. */
export const servedManifest: Effect.Effect<Option.Option<AppManifest>> =
  Effect.tryPromise(() =>
    fetch(MANIFEST_PATH, { cache: 'no-store' }).then((response) =>
      response.json(),
    ),
  ).pipe(
    Effect.flatMap(Schema.decodeUnknownEffect(AppManifest)),
    Effect.option,
  );

/** What `updatesFromPwa` asks beyond the service worker: the native app, and the site's manifest. */
export interface Around {
  readonly app?: AppUpdate['Service'];
  readonly served?: Effect.Effect<Option.Option<AppManifest>>;
}

/** `Updates` over a page's PWA client: the service worker does the work, and this reports on it. */
export const updatesFromPwa = (
  pwa: PwaService,
  running: string,
  { app, served = servedManifest }: Around = {},
): Effect.Effect<Updates['Service']> =>
  Effect.gen(function* () {
    const asked = yield* SubscriptionRef.make<UpdateStatus>(
      UpdateStatus.Idle(),
    );

    const held: Effect.Effect<Held | null> =
      app === undefined || !app.available
        ? Effect.succeed(null)
        : Effect.gen(function* () {
            const store = yield* Effect.option(app.check);
            if (Option.isSome(store) && store.value._tag === 'UpdateAvailable')
              return Checked.StoreUpdate({ version: store.value.version });
            const next = yield* served;
            if (Option.isNone(next) || next.value.version === running)
              return null;
            const info = yield* Effect.option(app.info);
            if (Option.isNone(info)) return null;
            return pluginsFit(info.value.plugins, next.value.plugins)
              ? null
              : Checked.NeedsNewerApp({ version: next.value.version });
          });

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

    const check = SubscriptionRef.set(asked, UpdateStatus.Checking()).pipe(
      Effect.andThen(held),
      Effect.tap((stop) => (stop === null ? pwa.checkForUpdate : Effect.void)),
      Effect.onExit((exit) =>
        SubscriptionRef.set(
          asked,
          Exit.isSuccess(exit) && exit.value !== null
            ? heldStatus(exit.value)
            : UpdateStatus.Idle(),
        ),
      ),
      Effect.flatMap((stop): Effect.Effect<Checked, UpdateError> =>
        stop === null
          ? Effect.flatMap(SubscriptionRef.get(pwa.status), found)
          : Effect.succeed(stop),
      ),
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
      asking: UpdateStatus,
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
          return Effect.succeed(asking);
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
      current,
      check,
      switchToNew,
      status: Stream.zipLatest(
        SubscriptionRef.changes(pwa.status),
        SubscriptionRef.changes(asked),
      ).pipe(
        Stream.mapEffect(([status, asking]) => statusOf(status, asking)),
        Stream.changes,
      ),
    };
  });

/**
 * `Updates` on the web, from the page's one PWA client.
 *
 * Without a service worker, as in development, the app is always `Latest`.
 * Given `AppUpdate`, as `webUpdates.pipe(Layer.provideMerge(AppUpdate's
 * layer))`, a native app asks its store first.
 */
export const webUpdates: Layer.Layer<Updates> = Layer.effect(
  Updates,
  Effect.gen(function* () {
    const pwa = yield* pwaClient;
    const app = yield* Effect.serviceOption(AppUpdate);
    return yield* updatesFromPwa(
      pwa,
      pwaVersion().buildId ?? 'development',
      Option.match(app, { onNone: () => ({}), onSome: (app) => ({ app }) }),
    );
  }),
);
