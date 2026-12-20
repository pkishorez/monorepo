import type {
  PwaService,
  PwaStatus,
  WorkerVersion,
} from '@kestack/kabuki/pwa/types';
import { Effect, Fiber, Option, Stream, SubscriptionRef } from 'effect';
import { describe, expect, it } from 'vitest';
import {
  type AppInfo,
  type AppUpdate,
  pluginsFit,
  StoreCheck,
} from '../../app-update/index.ts';
import {
  type AppManifest,
  Checked,
  UpdateStatus,
  updatesFromPwa,
} from '../index.ts';

const status = (tag: PwaStatus['_tag'], fields: object = {}): PwaStatus =>
  ({ _tag: tag, ...fields }) as PwaStatus;

const held = (buildId: string): WorkerVersion => ({
  buildId,
  builtAt: '2026-12-20T10:00:00.000Z',
  downloadedAt: '2026-12-20T10:05:00.000Z',
  files: [
    { url: '/assets/app.js', bytes: 300 },
    { url: '/_shell.html', bytes: 20 },
  ],
});

const fakePwa = (
  options: {
    readonly start?: PwaStatus;
    readonly workers?: Partial<
      Record<'active' | 'waiting' | 'installing', WorkerVersion>
    >;
    readonly onCheck?: PwaStatus;
    readonly onApply?: PwaStatus;
  } = {},
) =>
  Effect.gen(function* () {
    const ref = yield* SubscriptionRef.make(options.start ?? status('Ready'));
    const calls = { check: 0, apply: 0 };
    const pwa = {
      status: ref,
      checkForUpdate: Effect.suspend(() => {
        calls.check++;
        return options.onCheck === undefined
          ? Effect.void
          : SubscriptionRef.set(ref, options.onCheck);
      }),
      applyUpdate: Effect.suspend(() => {
        calls.apply++;
        return options.onApply === undefined
          ? Effect.void
          : SubscriptionRef.set(ref, options.onApply);
      }),
      updateToNewest: Effect.void,
      clearRuntimeCache: Effect.void,
      versionOf: (slot: 'active' | 'waiting' | 'installing') =>
        Effect.succeed(Option.fromNullishOr(options.workers?.[slot])),
    } satisfies PwaService;
    return { pwa, ref, calls };
  });

const run = <A, E>(effect: Effect.Effect<A, E>) =>
  Effect.runPromise(Effect.result(effect));

describe('Updates on the web', () => {
  it('reads the running version from the active worker: when it was built and downloaded, each file and its size', async () => {
    const result = await run(
      Effect.gen(function* () {
        const { pwa } = yield* fakePwa({ workers: { active: held('b1') } });
        return yield* (yield* updatesFromPwa(pwa, 'b1')).current;
      }),
    );
    expect(result).toEqual(
      expect.objectContaining({
        success: {
          id: 'b1',
          builtAt: '2026-12-20T10:00:00.000Z',
          downloadedAt: '2026-12-20T10:05:00.000Z',
          files: [
            { path: '/assets/app.js', bytes: 300 },
            { path: '/_shell.html', bytes: 20 },
          ],
          bytes: 320,
        },
      }),
    );
  });

  it('waits for the first install to finish before it reads the running version', async () => {
    const result = await run(
      Effect.gen(function* () {
        const { pwa, ref } = yield* fakePwa({
          start: status('Installing'),
          workers: { active: held('b1') },
        });
        const updates = yield* updatesFromPwa(pwa, 'b1');
        const reading = yield* Effect.forkChild(updates.current);
        yield* Effect.sleep('5 millis');
        const early = reading.pollUnsafe();
        yield* SubscriptionRef.set(ref, status('Ready'));
        return [early, (yield* Fiber.join(reading)).files.length] as const;
      }),
    );
    expect(result).toEqual(
      expect.objectContaining({ success: [undefined, 2] }),
    );
  });

  it('is the page’s own version with no files when no worker runs, as in development', async () => {
    const result = await run(
      Effect.gen(function* () {
        const { pwa } = yield* fakePwa({ start: status('Unsupported') });
        return yield* (yield* updatesFromPwa(pwa, 'development')).current;
      }),
    );
    expect(result).toEqual(
      expect.objectContaining({
        success: {
          id: 'development',
          builtAt: null,
          downloadedAt: null,
          files: [],
          bytes: 0,
        },
      }),
    );
  });

  it('checks now, and is Latest when nothing newer is out', async () => {
    const result = await run(
      Effect.gen(function* () {
        const { pwa, calls } = yield* fakePwa();
        const checked = yield* (yield* updatesFromPwa(pwa, 'b1')).check;
        return [checked, calls.check] as const;
      }),
    );
    expect(result).toEqual(
      expect.objectContaining({ success: [Checked.Latest(), 1] }),
    );
  });

  it('answers Downloading when the check finds a newer version, which downloads by itself', async () => {
    const result = await run(
      Effect.gen(function* () {
        const { pwa } = yield* fakePwa({ workers: { installing: held('b2') } });
        return yield* (yield* updatesFromPwa(pwa, 'b1')).check;
      }),
    );
    expect(result).toEqual(
      expect.objectContaining({
        success: Checked.Downloading({ version: 'b2' }),
      }),
    );
  });

  it('answers Downloaded when a newer version is ready', async () => {
    const result = await run(
      Effect.gen(function* () {
        const { pwa } = yield* fakePwa({
          onCheck: status('UpdateReady'),
          workers: { waiting: held('b2') },
        });
        return yield* (yield* updatesFromPwa(pwa, 'b1')).check;
      }),
    );
    expect(result).toEqual(
      expect.objectContaining({
        success: Checked.Downloaded({ version: 'b2' }),
      }),
    );
  });

  it('fails a check when the newer version stopped downloading', async () => {
    const result = await run(
      Effect.gen(function* () {
        const { pwa } = yield* fakePwa({ onCheck: status('UpdateFailed') });
        return yield* (yield* updatesFromPwa(pwa, 'b1')).check;
      }),
    );
    expect(result._tag).toBe('Failure');
  });

  it('switches to the downloaded version', async () => {
    const result = await run(
      Effect.gen(function* () {
        const { pwa, calls } = yield* fakePwa({
          start: status('UpdateReady'),
          onApply: status('Updating'),
        });
        yield* (yield* updatesFromPwa(pwa, 'b1')).switchToNew;
        return calls.apply;
      }),
    );
    expect(result).toEqual(expect.objectContaining({ success: 1 }));
  });

  it('refuses to switch with nothing downloaded, or when the new version does not take over', async () => {
    const [none, refused] = await Promise.all([
      run(
        Effect.gen(function* () {
          const { pwa } = yield* fakePwa();
          yield* (yield* updatesFromPwa(pwa, 'b1')).switchToNew;
        }),
      ),
      run(
        Effect.gen(function* () {
          const { pwa } = yield* fakePwa({ start: status('UpdateReady') });
          yield* (yield* updatesFromPwa(pwa, 'b1')).switchToNew;
        }),
      ),
    ]);
    expect(none._tag).toBe('Failure');
    expect(refused._tag).toBe('Failure');
  });

  it('streams the status: idle, then the download as it goes, then ready', async () => {
    const result = await run(
      Effect.gen(function* () {
        const { pwa, ref } = yield* fakePwa({
          workers: { waiting: held('b2') },
        });
        const updates = yield* updatesFromPwa(pwa, 'b1');
        const seen: Array<UpdateStatus> = [];
        const heard = (count: number) =>
          Effect.gen(function* () {
            while (seen.length < count) yield* Effect.sleep('1 millis');
          });
        const reading = yield* updates.status.pipe(
          Stream.tap((next) => Effect.sync(() => void seen.push(next))),
          Stream.take(4),
          Stream.runDrain,
          Effect.forkChild,
        );
        yield* heard(1);
        const changes = [
          status('UpdateDownloading', { buildId: 'b2', done: 1, total: 2 }),
          status('UpdateDownloading', { buildId: 'b2', done: 2, total: 2 }),
          status('UpdateReady'),
        ];
        for (const [index, next] of changes.entries()) {
          yield* SubscriptionRef.set(ref, next);
          yield* heard(index + 2);
        }
        yield* Fiber.join(reading);
        return seen;
      }),
    );
    expect(result).toEqual(
      expect.objectContaining({
        success: [
          UpdateStatus.Idle(),
          UpdateStatus.Downloading({ version: 'b2', done: 1, total: 2 }),
          UpdateStatus.Downloading({ version: 'b2', done: 2, total: 2 }),
          UpdateStatus.Downloaded({ version: 'b2' }),
        ],
      }),
    );
  });

  const app = (
    store: StoreCheck,
    plugins: Record<string, string>,
  ): AppUpdate['Service'] => ({
    available: true,
    info: Effect.succeed<AppInfo>({
      version: '1.0.0',
      build: '3',
      channel: 'Store',
      plugins,
    }),
    check: Effect.succeed(store),
    openStore: Effect.void,
  });

  const served = (plugins: Record<string, string>) =>
    Effect.succeed(
      Option.some<AppManifest>({
        app: 'app.example.notes',
        version: 'b2',
        builtAt: '2026-12-20T10:00:00.000Z',
        files: [],
        plugins,
      }),
    );

  it('in a native app, answers StoreUpdate when the store has a newer app, and leaves the website alone', async () => {
    const result = await run(
      Effect.gen(function* () {
        const { pwa, calls } = yield* fakePwa();
        const updates = yield* updatesFromPwa(pwa, 'b1', {
          app: app(StoreCheck.UpdateAvailable({ version: '1.1.0' }), {}),
          served: served({}),
        });
        const checked = yield* updates.check;
        const now = yield* Stream.runHead(updates.status);
        return [checked, now, calls.check] as const;
      }),
    );
    expect(result).toEqual(
      expect.objectContaining({
        success: [
          Checked.StoreUpdate({ version: '1.1.0' }),
          Option.some(UpdateStatus.StoreUpdate({ version: '1.1.0' })),
          0,
        ],
      }),
    );
  });

  it('in a native app, answers NeedsNewerApp and downloads nothing when the new website needs newer plugins', async () => {
    const result = await run(
      Effect.gen(function* () {
        const { pwa, calls } = yield* fakePwa();
        const updates = yield* updatesFromPwa(pwa, 'b1', {
          app: app(StoreCheck.UpToDate(), { '@x/haptics': '1.0.0' }),
          served: served({ '@x/haptics': '1.1.0' }),
        });
        return [yield* updates.check, calls.check] as const;
      }),
    );
    expect(result).toEqual(
      expect.objectContaining({
        success: [Checked.NeedsNewerApp({ version: 'b2' }), 0],
      }),
    );
  });

  it('in a native app, downloads the new website when the app’s plugins fit it', async () => {
    const result = await run(
      Effect.gen(function* () {
        const { pwa, calls } = yield* fakePwa({
          workers: { installing: held('b2') },
        });
        const updates = yield* updatesFromPwa(pwa, 'b1', {
          app: app(StoreCheck.NotFromStore(), { '@x/haptics': '1.2.0' }),
          served: served({ '@x/haptics': '1.1.5', '@x/other': '3.0.0' }),
        });
        return [yield* updates.check, calls.check] as const;
      }),
    );
    expect(result).toEqual(
      expect.objectContaining({
        success: [Checked.Downloading({ version: 'b2' }), 1],
      }),
    );
  });
});

describe('pluginsFit', () => {
  it('fits on the same major with the app’s minor at least the website’s', () => {
    expect(pluginsFit({ a: '1.2.0' }, { a: '1.2.9' })).toBe(true);
    expect(pluginsFit({ a: '1.3.0' }, { a: '1.2.0' })).toBe(true);
    expect(pluginsFit({ a: '1.2.0' }, { a: '1.3.0' })).toBe(false);
    expect(pluginsFit({ a: '2.0.0' }, { a: '1.0.0' })).toBe(false);
  });

  it('leaves out a plugin the app does not carry', () => {
    expect(pluginsFit({}, { a: '1.0.0' })).toBe(true);
  });
});
