import { Effect, Layer, PubSub, Stream } from 'effect';
import { TestClock } from 'effect/testing';
import { Runtime } from '@kestack/kabuki';
import { describe, expect, it } from 'vitest';
import type { InstalledPage } from '@kestack/connect-host-contract';
import { Cloud } from '../../../../../../../../services/cloud/contract/index.ts';
import {
  type FrameEvent,
  Frames,
} from '../../../../../../../../services/frames/contract/index.ts';
import {
  type Kept,
  PageRefused,
  Pages,
} from '../../../../../../../../services/pages/contract/index.ts';
import { Page } from '../index.ts';

const AT = { plugin: 'todos', account: 'ada' };

const keptAt = (version: string): Kept => ({
  url: `kestack-page://todos.kestack-page.invalid/?connect-version=${version}`,
  version,
  installedAt: 1,
});

interface World {
  readonly kept: Kept | null;
  readonly served: Effect.Effect<string, PageRefused>;
  readonly install: Effect.Effect<Kept, PageRefused>;
  readonly versions: ReadonlyArray<string>;
  readonly status?: { readonly _tag: string } | null;
}

const opened = (world: World) =>
  Effect.gen(function* () {
    const asked = yield* PubSub.unbounded<FrameEvent>();
    const shown: Array<InstalledPage | null> = [];
    const counted = { installs: 0, checks: 0 };
    const layer = Layer.mergeAll(
      Layer.succeed(
        Pages,
        Pages.of({
          local: Effect.succeed(true),
          build: () => Effect.fail(new PageRefused({ why: 'unused' })),
          kept: () => Effect.succeed(world.kept),
          install: () =>
            Effect.andThen(
              Effect.sync(() => void counted.installs++),
              world.install,
            ),
          served: () =>
            Effect.andThen(
              Effect.sync(() => void counted.checks++),
              world.served,
            ),
        }),
      ),
      Layer.succeed(
        Frames,
        Frames.of({
          events: () => Stream.fromPubSub(asked),
          showInstalled: (_, installed) =>
            Stream.runForEach(installed, (now) =>
              Effect.sync(() => void shown.push(now)),
            ),
          showLinks: (_, links) => Stream.runDrain(links),
          showVersion: (_, version) => Stream.runDrain(version),
        }),
      ),
      Layer.succeed(
        Cloud,
        Cloud.of({
          listing: () =>
            Stream.concat(
              Stream.make({
                _tag: 'Listed' as const,
                plugins: [],
                computers: world.versions.map((version, at) => ({
                  id: `c${at}`,
                  name: `c${at}`,
                  reported: `c${at}`,
                  kind: 'mac' as const,
                  online: true,
                  lastSeen: 1,
                  outdated: false,
                  plugins: [
                    {
                      plugin: 'todos',
                      on: true,
                      version,
                      status: world.status ?? null,
                    },
                  ],
                })),
              }),
              Stream.never,
            ),
          refresh: () => Effect.void,
          awaitComputer: () => Effect.never,
          change: () => Effect.void,
          releases: () => Stream.empty,
        } as never),
      ),
    );
    const runtime = yield* Runtime.scoped(Page, { input: AT, layer });
    const page = () =>
      runtime.snapshot.root as unknown as {
        readonly _tag: string;
        readonly state: Record<string, unknown>;
      };
    const settles = (tag: string) =>
      Effect.gen(function* () {
        for (let tries = 0; tries < 200 && page()._tag !== tag; tries++)
          yield* Effect.sleep('5 millis');
        return page();
      });
    const asks = (event: FrameEvent) => PubSub.publish(asked, event);
    return { page, settles, asks, shown, counted };
  });

const run = <A>(effect: Effect.Effect<A, never, never>) =>
  Effect.runPromise(effect);

describe('the copy of a page the phone keeps', () => {
  it('comes back as the copy it kept, and shows it to the frame', () =>
    run(
      Effect.scoped(
        Effect.gen(function* () {
          const world = yield* opened({
            kept: keptAt('1'),
            served: Effect.succeed('1'),
            install: Effect.succeed(keptAt('1')),
            versions: [],
          });
          const page = yield* world.settles('Installed');
          expect(page._tag).toBe('Installed');
          expect(world.counted.installs).toBe(0);
          yield* Effect.sleep('10 millis');
          expect(world.shown.at(-1)).toMatchObject({
            version: '1',
            busy: null,
          });
        }),
      ),
    ));

  it('downloads once when the page asks to update twice at once', () =>
    run(
      Effect.scoped(
        Effect.gen(function* () {
          const world = yield* opened({
            kept: keptAt('1'),
            served: Effect.succeed('2'),
            install: Effect.as(Effect.sleep('30 millis'), keptAt('2')),
            versions: [],
          });
          yield* world.settles('Installed');
          yield* Effect.sleep('10 millis');
          yield* world.asks({ _tag: 'UpdateAsked' });
          yield* world.asks({ _tag: 'UpdateAsked' });
          yield* world.asks({ _tag: 'CheckAsked' });
          yield* world.settles('Updating');
          yield* Effect.sleep('80 millis');
          const page = world.page();
          expect(page._tag).toBe('Installed');
          expect(world.counted).toEqual({ installs: 1, checks: 0 });
        }),
      ),
    ));

  it('takes a newer copy once when its Computers move on, and does not ask again while Cloud serves the same', () =>
    run(
      Effect.scoped(
        Effect.gen(function* () {
          const world = yield* opened({
            kept: keptAt('1'),
            served: Effect.succeed('1'),
            install: Effect.succeed(keptAt('1')),
            versions: ['2'],
          });
          yield* world.settles('Installed');
          yield* Effect.sleep('60 millis');
          expect(world.page()._tag).toBe('Installed');
          expect(world.counted.installs).toBe(1);
        }),
      ),
    ));

  it('waits for its Computer to run a new Version before it downloads the page', () =>
    run(
      Effect.scoped(
        Effect.gen(function* () {
          const world = yield* opened({
            kept: keptAt('1'),
            served: Effect.succeed('1'),
            install: Effect.succeed(keptAt('2')),
            versions: ['2'],
            status: { _tag: 'Preparing' },
          });
          yield* world.settles('Installed');
          yield* Effect.sleep('60 millis');
          expect(world.counted.installs).toBe(0);
        }),
      ),
    ));

  it('keeps the copy it has and says why when an update fails, or never ends', () =>
    run(
      Effect.scoped(
        Effect.gen(function* () {
          const world = yield* opened({
            kept: keptAt('1'),
            served: Effect.succeed('2'),
            install: Effect.fail(new PageRefused({ why: 'offline' })),
            versions: [],
          });
          yield* world.settles('Installed');
          yield* Effect.sleep('10 millis');
          yield* world.asks({ _tag: 'UpdateAsked' });
          const page = yield* world.settles('Failed');
          expect(page.state).toMatchObject({
            why: 'offline',
            kept: keptAt('1'),
          });
          yield* Effect.sleep('10 millis');
          expect(world.shown.at(-1)).toMatchObject({
            version: '1',
            failed: 'offline',
          });
        }),
      ),
    ));

  it('fails a check Cloud never answers, and keeps the copy it has', () =>
    run(
      Effect.scoped(
        Effect.gen(function* () {
          const world = yield* opened({
            kept: keptAt('1'),
            served: Effect.never,
            install: Effect.succeed(keptAt('1')),
            versions: [],
          });
          const reaches = (tag: string) =>
            Effect.gen(function* () {
              for (
                let turns = 0;
                turns < 100 && world.page()._tag !== tag;
                turns++
              )
                yield* Effect.yieldNow;
              return world.page();
            });
          yield* reaches('Installed');
          yield* world.asks({ _tag: 'CheckAsked' });
          expect((yield* reaches('Checking'))._tag).toBe('Checking');
          yield* TestClock.adjust('30 seconds');
          const page = yield* reaches('Failed');
          expect(page._tag).toBe('Failed');
          expect(page.state).toMatchObject({
            why: 'Cloud took too long to answer.',
            kept: keptAt('1'),
          });
        }),
      ).pipe(Effect.provide(TestClock.layer())),
    ));
});
