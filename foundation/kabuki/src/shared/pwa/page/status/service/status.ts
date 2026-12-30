import {
  Data,
  Deferred,
  Duration,
  Effect,
  Option,
  Stream,
  SubscriptionRef,
} from 'effect';
import {
  type CommandBody,
  type CommandReply,
  makeCommand,
  matchCommandReply,
  matchProgress,
  type UpdateConfig,
  type VersionFile,
} from '../../../build/index.ts';
import { listen } from './dom.ts';

const REPLY_TIMEOUT = '3 seconds';

export const sendCommand = (
  worker: Pick<ServiceWorker, 'postMessage'>,
  command: 'SKIP_WAITING' | CommandBody,
  timeout: Duration.Input = REPLY_TIMEOUT,
): Effect.Effect<Option.Option<CommandReply>> =>
  Effect.callback<Option.Option<CommandReply>>((resume) => {
    const channel = new MessageChannel();
    channel.port1.onmessage = (event: MessageEvent) =>
      resume(Effect.succeed(matchCommandReply(event.data)));
    try {
      worker.postMessage(makeCommand(command), [channel.port2]);
    } catch {
      resume(Effect.succeed(Option.none()));
    }
    return Effect.sync(() => channel.port1.close());
  }).pipe(Effect.timeoutOption(timeout), Effect.map(Option.flatten));

/**
 * The page's one view of its service worker.
 *
 * - `Unsupported`: no service workers here, or the PWA is off in this build.
 * - `Installing`: first visit; the worker is saving this build's files.
 * - `Ready`: the worker is active; the app works offline.
 * - `UpdateDownloading`, `UpdateFailed`: a newer build is saving its files, or stopped.
 * - `UpdateReady`: a newer build is downloaded and waiting.
 * - `Updating`: the update was accepted; every page is about to reload.
 */
export type PwaStatus = Data.TaggedEnum<{
  Unsupported: {};
  Installing: {};
  Ready: {};
  UpdateDownloading: {
    readonly buildId: string;
    readonly done: number;
    readonly total: number;
  };
  UpdateFailed: {};
  UpdateReady: {};
  Updating: {};
}>;
export const PwaStatus = Data.taggedEnum<PwaStatus>();

/** The build a worker holds: its Build ID, and each file with its size. */
export interface WorkerVersion {
  readonly buildId: string;
  /** When it was built, ISO 8601; `null` from a worker too old to say. */
  readonly builtAt: string | null;
  /** When its last file was saved, ISO 8601; `null` while it downloads. */
  readonly downloadedAt: string | null;
  readonly files: ReadonlyArray<VersionFile>;
}

/** Which of the registration's workers to ask. */
export type WorkerSlot = 'active' | 'waiting' | 'installing';

export interface StatusService {
  readonly status: SubscriptionRef.SubscriptionRef<PwaStatus>;
  readonly checkForUpdate: Effect.Effect<void>;
  readonly applyUpdate: Effect.Effect<void>;
  readonly updateToNewest: Effect.Effect<void>;
  /** Asks a worker which build it holds; none when there is no such worker, or it does not answer. */
  readonly versionOf: (
    slot: WorkerSlot,
  ) => Effect.Effect<Option.Option<WorkerVersion>>;
}

export const unsupported = Effect.map(
  SubscriptionRef.make<PwaStatus>(PwaStatus.Unsupported()),
  (status): StatusService => ({
    status,
    checkForUpdate: Effect.void,
    applyUpdate: Effect.void,
    updateToNewest: Effect.void,
    versionOf: () => Effect.succeed(Option.none()),
  }),
);

export const makeStatus = Effect.fnUntraced(function* (
  config: UpdateConfig,
  registered: Option.Option<ServiceWorkerRegistration>,
  registering: Effect.Effect<Option.Option<ServiceWorkerRegistration>>,
) {
  const status = yield* SubscriptionRef.make<PwaStatus>(PwaStatus.Installing());
  if (Option.isSome(registered)) {
    yield* Effect.forkScoped(registering);
    return yield* follow(config, registered.value, status);
  }
  const followed = yield* Deferred.make<StatusService>();
  const now = <A>(
    ask: (service: StatusService) => Effect.Effect<A>,
    otherwise: A,
  ) =>
    Effect.flatMap(
      Deferred.poll(followed),
      Option.match({
        onNone: () => Effect.succeed(otherwise),
        onSome: (service) => Effect.flatMap(service, ask),
      }),
    );
  yield* Effect.forkScoped(
    Effect.flatMap(
      registering,
      Option.match({
        onNone: () => SubscriptionRef.set(status, PwaStatus.Unsupported()),
        onSome: (registration) =>
          Effect.flatMap(follow(config, registration, status), (service) =>
            Deferred.succeed(followed, service),
          ),
      }),
    ),
  );
  return {
    status,
    checkForUpdate: now((service) => service.checkForUpdate, undefined),
    applyUpdate: now((service) => service.applyUpdate, undefined),
    updateToNewest: Effect.flatMap(
      Deferred.await(followed),
      (service) => service.updateToNewest,
    ),
    versionOf: (slot: WorkerSlot) =>
      now((service) => service.versionOf(slot), Option.none<WorkerVersion>()),
  } satisfies StatusService;
});

const follow = Effect.fnUntraced(function* (
  config: UpdateConfig,
  registration: ServiceWorkerRegistration,
  status: SubscriptionRef.SubscriptionRef<PwaStatus>,
) {
  const container = navigator.serviceWorker;
  const hasUpdate = () =>
    registration.waiting !== null && container.controller !== null;
  const initial = (): PwaStatus =>
    hasUpdate()
      ? PwaStatus.UpdateReady()
      : registration.active === null
        ? PwaStatus.Installing()
        : PwaStatus.Ready();

  yield* SubscriptionRef.set(status, initial());
  const set = (next: PwaStatus) =>
    Effect.runSync(
      SubscriptionRef.update(status, (current) =>
        current._tag === 'Updating' ? current : next,
      ),
    );

  const watchInstalling = (worker: ServiceWorker | null) =>
    worker?.addEventListener('statechange', () => {
      if (worker.state === 'installed' && hasUpdate()) {
        set(PwaStatus.UpdateReady());
      } else if (worker.state === 'redundant') {
        set(
          registration.active === null
            ? PwaStatus.Unsupported()
            : PwaStatus.UpdateFailed(),
        );
      }
    });

  let checking = false;
  const checkForUpdate = Effect.gen(function* () {
    const current = yield* SubscriptionRef.get(status);
    if (
      checking ||
      (current._tag !== 'Ready' && current._tag !== 'UpdateFailed')
    )
      return;
    checking = true;
    yield* Effect.tryPromise(() => registration.update()).pipe(
      Effect.ignore,
      Effect.ensuring(Effect.sync(() => (checking = false))),
    );
    if (hasUpdate()) set(PwaStatus.UpdateReady());
  });

  const applyUpdate = Effect.gen(function* () {
    const waiting = registration.waiting;
    const accepted = yield* SubscriptionRef.modify(status, (current) =>
      current._tag === 'UpdateReady' && waiting !== null
        ? [true, PwaStatus.Updating()]
        : [false, current],
    );
    if (!accepted || waiting === null) return;
    const reply = yield* sendCommand(waiting, 'SKIP_WAITING');
    if (Option.isNone(reply) || reply.value.type === 'FAILED') {
      yield* Effect.logWarning(
        'kabuki/pwa: waiting worker did not activate',
        reply,
      );
      yield* SubscriptionRef.set(status, PwaStatus.UpdateReady());
    }
  });

  let toNewest = false;
  const updateToNewest = Effect.suspend(() => {
    if (toNewest) return Effect.void;
    toNewest = true;
    return checkForUpdate.pipe(
      Effect.andThen(
        SubscriptionRef.changes(status).pipe(
          Stream.filter((now) => now._tag === 'UpdateReady'),
          Stream.take(1),
          Stream.runDrain,
        ),
      ),
      Effect.andThen(applyUpdate),
    );
  });

  let hadController = container.controller !== null;
  let reloading = false;
  yield* listen(container, 'controllerchange', () => {
    if (!hadController) {
      hadController = true;
      set(PwaStatus.Ready());
      return;
    }
    if (reloading) return;
    reloading = true;
    Effect.runSync(SubscriptionRef.set(status, PwaStatus.Updating()));
    window.location.reload();
  });

  yield* listen(container, 'message', (event) => {
    const progress = matchProgress((event as MessageEvent).data);
    if (progress._tag === 'None' || container.controller === null) return;
    const { buildId, done, total } = progress.value;
    Effect.runSync(
      SubscriptionRef.update(status, (current) =>
        current._tag === 'UpdateReady' || current._tag === 'Updating'
          ? current
          : PwaStatus.UpdateDownloading({ buildId, done, total }),
      ),
    );
  });
  container.startMessages();

  const versionOf = (slot: WorkerSlot) =>
    Effect.suspend(() => {
      const worker = registration[slot];
      if (worker === null) return Effect.succeed(Option.none<WorkerVersion>());
      return sendCommand(worker, { type: 'kabuki:version' }).pipe(
        Effect.map(
          Option.flatMap((reply) =>
            reply.type === 'kabuki:version'
              ? Option.some<WorkerVersion>({
                  buildId: reply.buildId,
                  builtAt: reply.builtAt ?? null,
                  downloadedAt: reply.downloadedAt ?? null,
                  files: reply.files,
                })
              : Option.none(),
          ),
        ),
      );
    });

  watchInstalling(registration.installing);
  yield* listen(registration, 'updatefound', () =>
    watchInstalling(registration.installing),
  );

  const runCheck = () => void Effect.runFork(checkForUpdate);
  yield* listen(window, 'focus', runCheck);
  yield* listen(document, 'visibilitychange', () => {
    if (document.visibilityState === 'visible') runCheck();
  });
  yield* Effect.forkScoped(
    Effect.sleep(Duration.minutes(config.checkIntervalMinutes)).pipe(
      Effect.andThen(checkForUpdate),
      Effect.forever,
    ),
  );

  return {
    status,
    checkForUpdate,
    applyUpdate,
    updateToNewest,
    versionOf,
  } satisfies StatusService;
});
