import { Effect, FileSystem, Path } from 'effect';
import type { ListedStory, Report } from '@kestack/devtools-kabuki/devtools';

import type { Run, ShotSize } from '../../../rpc/shots/contract/index.js';
import { ShotsRefused } from '../contract/index.js';
import type { Happened } from '../contract/index.js';
import { TabLost } from './tab.js';
import type { Tab, Tabs } from './tab.js';

const ONE_WITHIN = '10 seconds';

export interface TakeOptions {
  readonly tabs: Tabs;
  readonly atOnce: number;
  readonly folder: string;
  readonly sizes: ReadonlyArray<ShotSize>;
  readonly story: string | undefined;
  readonly tell: (happened: Happened) => Effect.Effect<void>;
}

const chosen = (
  listed: ReadonlyArray<ListedStory>,
  story: string | undefined,
) =>
  listed.filter(
    ({ id }) => story === undefined || `/${id}/`.includes(`/${story}/`),
  );

const runOf = ({ stories, failure }: Report): Run => ({
  steps: stories.flatMap(({ name, steps, expect }) => [
    ...steps.map(({ label, ok, reason }) => ({
      story: name,
      label,
      ok,
      reason: reason ?? null,
    })),
    ...(expect === 'none'
      ? []
      : [
          {
            story: name,
            label: 'expect',
            ok: expect === 'held',
            reason: expect === 'held' ? null : expect,
          },
        ]),
  ]),
  failure: failure === null ? null : `${failure.reason} (at ${failure.story})`,
});

export const takeShots = ({
  tabs,
  atOnce,
  folder,
  sizes,
  story,
  tell,
}: TakeOptions) =>
  Effect.gen(function* () {
    const files = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const listed = yield* Effect.scoped(
      Effect.flatMap(tabs.open('mobile'), (tab) => tab.stories),
    ).pipe(
      Effect.catchTag('TabLost', ({ message }) =>
        Effect.fail(new ShotsRefused({ message })),
      ),
    );
    const stories = chosen(listed, story);
    if (stories.length === 0)
      return yield* new ShotsRefused({
        message:
          listed.length === 0
            ? 'The app has no Stories: it must run in fake mode.'
            : `No Story is named ${story}.`,
      });
    yield* tell({
      _tag: 'Listed',
      stories: stories.map(({ id, name, depth }) => ({ id, name, depth })),
    });

    const take = (tab: Tab, size: ShotSize, id: string) => {
      const file = path.join(folder, size, `${id}.png`);
      const missed = (run: Run) =>
        files
          .remove(file, { force: true })
          .pipe(
            Effect.ignore,
            Effect.andThen(tell({ _tag: 'Missed', story: id, size, run })),
          );
      const never = (failure: string) => missed({ steps: [], failure });
      return Effect.gen(function* () {
        const report = yield* tab.play(id);
        const run = runOf(report);
        if (run.failure !== null) return yield* missed(run);
        yield* files.makeDirectory(path.dirname(file), { recursive: true });
        yield* files.writeFile(file, yield* tab.picture);
        yield* tell({
          _tag: 'Taken',
          story: id,
          size,
          takenAt: Date.now(),
          run,
        });
      }).pipe(
        Effect.timeoutOrElse({
          duration: ONE_WITHIN,
          orElse: () =>
            Effect.fail(
              new TabLost({ message: `not done within ${ONE_WITHIN}` }),
            ),
        }),
        Effect.catchTag('StoryRefused', ({ reason }) => never(reason)),
        Effect.catchTag('PlatformError', ({ message }) => never(message)),
        Effect.catchTag('TabLost', (lost) =>
          Effect.andThen(never(lost.message), Effect.fail(lost)),
        ),
      );
    };

    const work = (size: ShotSize, left: Array<string>) =>
      Effect.gen(function* () {
        const tab = yield* tabs.open(size);
        while (left.length > 0) yield* take(tab, size, left.shift()!);
      }).pipe(
        Effect.scoped,
        Effect.catchTag('TabLost', () => Effect.void),
        Effect.repeat({ while: () => left.length > 0 }),
      );

    for (const size of sizes) {
      const left = stories.map(({ id }) => id);
      yield* Effect.all(
        Array.from({ length: Math.min(atOnce, stories.length) }, () =>
          work(size, left),
        ),
        { concurrency: 'unbounded', discard: true },
      );
    }
  });
