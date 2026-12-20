import { Context, Effect, Layer, Stream } from 'effect';
import { CliPlatform } from '@kestack/cli-platform/node';
import { Runtime } from '@kestack/kabuki';
import type { LiveInstance } from '@kestack/kabuki/types';

import type { KnownFakeApps, Project } from '../rpc/contract/index.js';
import { FakeApps, type FakeApp } from './actor-fake-apps/index.js';
import { FakeBuilds } from '../services/fake-builds/contract/index.js';
import { gitLayer } from '../services/git/real/index.js';
import { gitHubLayer } from '../services/github/real/index.js';
import { reviewsLayer } from '../services/reviews/real/index.js';
import { fakeBuildsLayer } from '../services/fake-builds/real/index.js';
import { KeptApps } from '../services/kept-apps/contract/index.js';
import { keptAppsLayer } from '../services/kept-apps/real/index.js';
import { Repositories } from '../services/repositories/contract/index.js';
import { repositoriesLayer } from '../services/repositories/real/index.js';
import { Shots } from '../services/shots/contract/index.js';
import { shotsLayer } from '../services/shots/real/index.js';

export class Kabuki extends Context.Service<
  Kabuki,
  {
    readonly fakeApps: LiveInstance<typeof FakeApps>;
    readonly fakeApp: (id: string) => LiveInstance<typeof FakeApp> | undefined;
    readonly project: (id: string) => Project | undefined;
    readonly known: Stream.Stream<KnownFakeApps>;
  }
>()('Devtools/server/Kabuki') {}

type Needed = FakeBuilds | KeptApps | Repositories | Shots;

const running = ({ origin }: { readonly origin: string }) =>
  Layer.effect(
    Kabuki,
    Effect.gen(function* () {
      const services = yield* Effect.context<Needed>();
      const runtime = yield* Runtime.scoped(FakeApps, {
        input: { origin },
        layer: Layer.succeedContext(
          Context.pick(FakeBuilds, KeptApps, Repositories, Shots)(services),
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
        project: (id) => root.model.projects.find((one) => one.id === id),
        known: snapshots.pipe(
          Stream.map((now) => now.root.model),
          Stream.filter(({ recalled }) => recalled),
          Stream.changes,
          Stream.map((model) => ({
            running: model.running.map(({ app }) => app),
            kept: model.kept,
            projects: model.projects,
          })),
        ),
      };
    }),
  );

export const kabukiLive = ({ origin }: { readonly origin: string }) =>
  running({ origin }).pipe(
    Layer.provideMerge(
      Layer.mergeAll(
        fakeBuildsLayer,
        keptAppsLayer(),
        repositoriesLayer,
        gitLayer,
        gitHubLayer,
        reviewsLayer,
        shotsLayer({ devtools: origin }),
      ).pipe(
        Layer.provide(
          CliPlatform.layer({ app: 'devtools', environment: 'local' }),
        ),
      ),
    ),
  );
