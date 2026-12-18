import { Context, Effect, Layer, Stream } from 'effect';
import { Runtime } from '@kestack/kabuki';
import type { LiveInstance } from '@kestack/kabuki/types';

import type { FakeApp } from '../rpc/contract/index.js';
import { FakeApps } from './actor-fake-apps/index.js';
import { FakeBuilds } from './services/fake-builds/contract/index.js';
import { fakeBuildsLayer } from './services/fake-builds/real/index.js';
import { Shots } from './services/shots/contract/index.js';
import { shotsLayer } from './services/shots/real/index.js';

export class Kabuki extends Context.Service<
  Kabuki,
  {
    readonly fakeApps: LiveInstance<typeof FakeApps>;
    readonly changes: Stream.Stream<ReadonlyArray<FakeApp>>;
  }
>()('Devtools/server/Kabuki') {}

const running = ({ origin }: { readonly origin: string }) =>
  Layer.effect(
    Kabuki,
    Effect.gen(function* () {
      const services = yield* Effect.context<FakeBuilds | Shots>();
      const runtime = yield* Runtime.scoped(FakeApps, {
        input: { origin },
        layer: Layer.succeedContext(Context.pick(FakeBuilds, Shots)(services)),
      });
      return {
        fakeApps: runtime.root,
        changes: Stream.unwrap(
          Effect.map(runtime.changes, Stream.fromQueue),
        ).pipe(
          Stream.map(({ root }) => root.model.running),
          Stream.changes,
          Stream.map((all) => all.map(({ app }) => app)),
        ),
      };
    }),
  );

export const kabukiLive = ({ origin }: { readonly origin: string }) =>
  running({ origin }).pipe(
    Layer.provideMerge(
      Layer.mergeAll(fakeBuildsLayer, shotsLayer({ devtools: origin })),
    ),
  );
