import { Effect, Fiber, Option, SubscriptionRef } from 'effect';
import { TestClock } from 'effect/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { run, statusTag } from '../../../tests/client-run.ts';
import {
  FakeBrowser,
  FakeWorker,
  fire,
  settle,
} from '../../../tests/fake-browser.ts';
import {
  BuildId,
  commandReply,
  makeProgress,
  matchCommand,
} from '../../../../build/index.ts';
import { PwaClient as Pwa, PwaStatus } from '../index.ts';

let browser: FakeBrowser;
beforeEach(() => {
  browser = new FakeBrowser();
  browser.install();
});
afterEach(() => {
  vi.unstubAllGlobals();
});

const controlled = () => {
  const active = new FakeWorker();
  browser.container.controller = active;
  browser.container.registration.active = active;
};

describe('status', () => {
  it('is Installing on a first visit, then Ready once the worker takes control, with no reload', async () => {
    const worker = new FakeWorker();
    worker.state = 'installing';
    browser.container.registration.installing = worker;
    const tags = await run(
      Effect.gen(function* () {
        const before = yield* statusTag;
        browser.container.registration.installing = null;
        browser.container.registration.active = worker;
        browser.container.controller = worker;
        yield* fire(browser.container, 'controllerchange');
        return [before, yield* statusTag];
      }),
    );
    expect(tags).toEqual(['Installing', 'Ready']);
    expect(browser.reload).not.toHaveBeenCalled();
  });

  it('is Unsupported when the first install fails', async () => {
    const worker = new FakeWorker();
    worker.state = 'installing';
    browser.container.registration.installing = worker;
    const tag = await run(
      Effect.gen(function* () {
        browser.container.registration.installing = null;
        worker.becomes('redundant');
        return yield* statusTag;
      }),
    );
    expect(tag).toBe('Unsupported');
  });

  it('is Ready when an active worker controls the page', async () => {
    controlled();
    expect(await run(statusTag)).toBe('Ready');
  });

  it('is Ready after a hard reload: active worker, no controller', async () => {
    browser.container.registration.active = new FakeWorker();
    expect(await run(statusTag)).toBe('Ready');
  });

  it('is UpdateReady when a waiting worker exists behind a controller', async () => {
    controlled();
    browser.container.registration.waiting = new FakeWorker();
    expect(await run(statusTag)).toBe('UpdateReady');
  });

  it('becomes UpdateReady when an installing update finishes installing', async () => {
    controlled();
    const tag = await run(
      Effect.gen(function* () {
        const registration = browser.container.registration;
        const next = new FakeWorker();
        next.state = 'installing';
        registration.installing = next;
        yield* fire(registration, 'updatefound');
        registration.installing = null;
        registration.waiting = next;
        next.becomes('installed');
        return yield* statusTag;
      }),
    );
    expect(tag).toBe('UpdateReady');
  });

  it('checks on focus, visibility and every checkIntervalMinutes, never while the page loads', async () => {
    controlled();
    const calls = await run(
      Effect.gen(function* () {
        const update = browser.container.registration.update;
        yield* settle;
        const onLoad = update.mock.calls.length;
        yield* fire(browser.window, 'focus');
        yield* settle;
        yield* fire(browser.document, 'visibilitychange');
        yield* settle;
        yield* TestClock.adjust('60 minutes');
        yield* settle;
        return [onLoad, update.mock.calls.length];
      }),
    );
    expect(calls).toEqual([0, 3]);
  });

  it('applyUpdate sends SKIP_WAITING to the waiting worker; controllerchange reloads', async () => {
    controlled();
    const waiting = new FakeWorker();
    browser.container.registration.waiting = waiting;
    const tag = await run(
      Effect.gen(function* () {
        const pwa = yield* Pwa;
        yield* pwa.applyUpdate;
        expect(browser.reload).not.toHaveBeenCalled();
        yield* fire(browser.container, 'controllerchange');
        yield* fire(browser.container, 'controllerchange');
        return yield* statusTag;
      }),
    );
    expect(waiting.received.map((m) => matchCommand(m))).toEqual([
      Option.some({ __pwaToolkit: 1, type: 'SKIP_WAITING' }),
    ]);
    expect(tag).toBe('Updating');
    expect(browser.reload).toHaveBeenCalledTimes(1);
  });

  it('updateToNewest checks, applies the update once it is downloaded, and only once per page load', async () => {
    controlled();
    const next = new FakeWorker();
    const tag = await run(
      Effect.gen(function* () {
        const pwa = yield* Pwa;
        yield* settle;
        const update = browser.container.registration.update;
        const checks = update.mock.calls.length;
        const fiber = yield* Effect.forkChild(pwa.updateToNewest);
        yield* settle;
        expect(update.mock.calls.length).toBe(checks + 1);
        const registration = browser.container.registration;
        next.state = 'installing';
        registration.installing = next;
        yield* fire(registration, 'updatefound');
        registration.installing = null;
        registration.waiting = next;
        next.becomes('installed');
        yield* Fiber.join(fiber);
        yield* pwa.updateToNewest;
        return yield* statusTag;
      }),
    );
    expect(next.received.map((m) => matchCommand(m))).toEqual([
      Option.some({ __pwaToolkit: 1, type: 'SKIP_WAITING' }),
    ]);
    expect(tag).toBe('Updating');
  });

  it('returns to UpdateReady when the waiting worker refuses', async () => {
    controlled();
    const waiting = new FakeWorker();
    waiting.reply = commandReply.failed('nope');
    browser.container.registration.waiting = waiting;
    const tag = await run(
      Effect.gen(function* () {
        yield* (yield* Pwa).applyUpdate;
        return yield* statusTag;
      }),
    );
    expect(tag).toBe('UpdateReady');
  });

  it('every page reloads on controllerchange, even one that did not accept', async () => {
    controlled();
    const tag = await run(
      Effect.gen(function* () {
        yield* fire(browser.container, 'controllerchange');
        return yield* statusTag;
      }),
    );
    expect(tag).toBe('Updating');
    expect(browser.reload).toHaveBeenCalledTimes(1);
  });

  it('shows how far a newer version has downloaded, from what its worker tells every page', async () => {
    controlled();
    const status = await run(
      Effect.gen(function* () {
        browser.container.hears(makeProgress('b2', 3, 40));
        return yield* SubscriptionRef.get((yield* Pwa).status);
      }),
    );
    expect(status).toEqual(
      PwaStatus.UpdateDownloading({ buildId: 'b2', done: 3, total: 40 }),
    );
  });

  it('shows no download on a first visit, when no worker controls the page yet', async () => {
    const tag = await run(
      Effect.gen(function* () {
        browser.container.hears(makeProgress('b1', 3, 40));
        return yield* statusTag;
      }),
    );
    expect(tag).not.toBe('UpdateDownloading');
  });

  it('is UpdateFailed when a newer version stops downloading, and checks again after', async () => {
    controlled();
    const [tag, checks] = await run(
      Effect.gen(function* () {
        const pwa = yield* Pwa;
        yield* settle;
        const registration = browser.container.registration;
        const next = new FakeWorker();
        next.state = 'installing';
        registration.installing = next;
        yield* fire(registration, 'updatefound');
        registration.installing = null;
        next.becomes('redundant');
        const tag = yield* statusTag;
        const before = registration.update.mock.calls.length;
        yield* pwa.checkForUpdate;
        return [tag, registration.update.mock.calls.length - before] as const;
      }),
    );
    expect(tag).toBe('UpdateFailed');
    expect(checks).toBe(1);
  });

  it('asks a worker which version it holds, and each file with its size', async () => {
    controlled();
    const waiting = new FakeWorker();
    waiting.reply = commandReply.version({
      buildId: BuildId.make('b2'),
      builtAt: '2026-12-20T10:00:00.000Z',
      downloadedAt: '2026-12-20T10:05:00.000Z',
      files: [{ url: '/assets/app.js', bytes: 120 }],
    });
    browser.container.registration.waiting = waiting;
    const [held, none] = await run(
      Effect.gen(function* () {
        const pwa = yield* Pwa;
        return [
          yield* pwa.versionOf('waiting'),
          yield* pwa.versionOf('installing'),
        ] as const;
      }),
    );
    expect(held).toEqual(
      Option.some({
        buildId: 'b2',
        builtAt: '2026-12-20T10:00:00.000Z',
        downloadedAt: '2026-12-20T10:05:00.000Z',
        files: [{ url: '/assets/app.js', bytes: 120 }],
      }),
    );
    expect(none).toEqual(Option.none());
  });
});
