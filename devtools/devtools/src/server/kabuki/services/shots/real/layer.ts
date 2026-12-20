import { availableParallelism } from 'node:os';

import type { FileSystem, Path } from 'effect';
import { Effect, Layer, Queue, Semaphore, Stream } from 'effect';

import { Shots, type ShotEvent, type ShotsRefused } from '../contract/index.js';
import { keepTabs } from './browser.js';
import { listedBy, takeShots } from './take.js';

const AT_ONCE = Math.min(8, Math.max(2, availableParallelism() - 2));

export const shotsLayer = ({ devtools }: { readonly devtools: string }) =>
  Layer.effect(
    Shots,
    Effect.gen(function* () {
      const context = yield* Effect.context<
        FileSystem.FileSystem | Path.Path
      >();
      const tabsOf = yield* keepTabs(devtools);
      const oneRun = yield* Semaphore.make(1);
      return Shots.of({
        scenes: ({ url }) =>
          tabsOf({ url, scale: undefined }).pipe(
            Effect.flatMap((tabs) => listedBy(tabs, 'mobile')),
            Effect.map((listed) =>
              listed.map(({ id, name, depth, kind }) => ({
                id,
                name,
                depth,
                kind: kind ?? 'app',
              })),
            ),
            Effect.scoped,
            oneRun.withPermit,
          ),
        take: ({ url, folder, sizes, scene, alone, atOnce, scale }) =>
          Stream.callback<ShotEvent, ShotsRefused>((queue) =>
            Effect.gen(function* () {
              const tabs = yield* tabsOf({ url, scale });
              yield* takeShots({
                tabs,
                atOnce: atOnce ?? AT_ONCE,
                folder,
                sizes,
                scene,
                alone,
                tell: (happened) =>
                  Effect.sync(() => Queue.offerUnsafe(queue, happened)),
              });
            }).pipe(
              Effect.scoped,
              oneRun.withPermit,
              Effect.provide(context),
              Effect.matchEffect({
                onFailure: (refused) => Queue.fail(queue, refused),
                onSuccess: () => Queue.end(queue),
              }),
            ),
          ),
      });
    }),
  );
