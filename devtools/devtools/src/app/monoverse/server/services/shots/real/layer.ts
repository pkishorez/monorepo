import { availableParallelism } from 'node:os';

import type { FileSystem, Path } from 'effect';
import { Effect, Layer, Queue, Semaphore, Stream } from 'effect';

import { Shots, type Happened, type ShotsRefused } from '../contract/index.js';
import { keepTabs } from './browser.js';
import { makeReport, pictureAt, readSaved } from './saved.js';
import { takeShots } from './take.js';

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
        saved: (folder) => Effect.provide(readSaved(folder), context),
        picture: (folder, size, story) =>
          Effect.provide(pictureAt(folder, size, story), context),
        take: ({ url, folder, sizes, story, atOnce, scale }) =>
          Stream.callback<Happened, ShotsRefused>((queue) =>
            Effect.gen(function* () {
              const report = yield* makeReport(
                folder,
                url,
                story === undefined,
              );
              const tabs = yield* tabsOf({ url, scale });
              yield* takeShots({
                tabs,
                atOnce: atOnce ?? AT_ONCE,
                folder,
                sizes,
                story,
                tell: (happened) =>
                  Effect.sync(() => {
                    report.hear(happened);
                    Queue.offerUnsafe(queue, happened);
                  }),
              }).pipe(Effect.ensuring(report.write));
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
