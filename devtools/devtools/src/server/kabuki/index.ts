import { Context, Effect, Layer, Stream } from 'effect';
import { Runtime } from '@kestack/kabuki';
import type { LiveInstance } from '@kestack/kabuki/types';

import type { AppShots, KnownFakeApps } from '../rpc/contract/index.js';
import { FakeApps, shotsOf, type FakeApp } from './actor-fake-apps/index.js';
import { FakeBuilds } from './services/fake-builds/contract/index.js';
import { fakeBuildsLayer } from './services/fake-builds/real/index.js';
import { RecentApps } from './services/recent-apps/contract/index.js';
import { recentAppsLayer } from './services/recent-apps/real/index.js';
import { Shots } from './services/shots/contract/index.js';
import { shotsLayer } from './services/shots/real/index.js';

export { pictureAt } from './actor-fake-apps/index.js';

export class Kabuki extends Context.Service<
  Kabuki,
  {
    readonly fakeApps: LiveInstance<typeof FakeApps>;
    readonly fakeApp: (id: string) => LiveInstance<typeof FakeApp> | undefined;
    readonly known: Stream.Stream<KnownFakeApps>;
    readonly shots: (id: string) => Stream.Stream<AppShots>;
  }
>()('Devtools/server/Kabuki') {}

const NO_SHOTS: AppShots = { taking: false, refused: null, stories: [] };

const SHOWN_EVERY = '200 millis';

type Needed = FakeBuilds | RecentApps | Shots;

const running = ({ origin }: { readonly origin: string }) =>
  Layer.effect(
    Kabuki,
    Effect.gen(function* () {
      const services = yield* Effect.context<Needed>();
      const runtime = yield* Runtime.scoped(FakeApps, {
        input: { origin },
        layer: Layer.succeedContext(
          Context.pick(FakeBuilds, RecentApps, Shots)(services),
        ),
      });
      const { root } = runtime;
      const snapshots = Stream.unwrap(
        Effect.map(runtime.changes, Stream.fromQueue),
      );
      return {
        fakeApps: root,
        fakeApp: (id) => {
          const row = root.model.running.find(({ app }) => app.id === id);
          return row && root.child('apps', row.build);
        },
        known: snapshots.pipe(
          Stream.map((now) => now.root.model),
          Stream.changes,
          Stream.map((model) => ({
            running: model.running.map(({ app }) => app),
            recent: model.recent,
          })),
        ),
        shots: (id) =>
          snapshots.pipe(
            Stream.map((now) =>
              now.root.children.apps.find(({ model }) => model.app.id === id),
            ),
            Stream.changes,
            Stream.map((app) => (app === undefined ? NO_SHOTS : shotsOf(app))),
            Stream.buffer({ capacity: 1, strategy: 'sliding' }),
            Stream.throttle({
              cost: (shown) => shown.length,
              units: 1,
              duration: SHOWN_EVERY,
              strategy: 'shape',
            }),
          ),
      };
    }),
  );

export const kabukiLive = ({ origin }: { readonly origin: string }) =>
  running({ origin }).pipe(
    Layer.provideMerge(
      Layer.mergeAll(
        fakeBuildsLayer,
        recentAppsLayer(),
        shotsLayer({ devtools: origin }),
      ),
    ),
  );
