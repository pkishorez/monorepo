import { Effect, FileSystem, Path } from 'effect';
import type { ListedStory } from '@kestack/devtools-kabuki/devtools';
import { ShotsRefused, TabLost } from './tab.js';
import type { Size, Tab, Tabs } from './tab.js';

const ONE_WITHIN = '10 seconds';

export interface Missed {
  readonly size: Size;
  readonly story: string;
  readonly why: string;
}

export interface Taken {
  readonly pictures: number;
  readonly missed: ReadonlyArray<Missed>;
}

export interface ShotsOptions {
  readonly tabs: Tabs;
  readonly atOnce: number;
  readonly folder: string;
  readonly sizes: ReadonlyArray<Size>;
  readonly story: string | undefined;
}

const chosen = (
  listed: ReadonlyArray<ListedStory>,
  story: string | undefined,
) =>
  listed
    .map(({ id }) => id)
    .filter((id) => story === undefined || `/${id}/`.includes(`/${story}/`));

export const takeShots = ({
  tabs,
  atOnce,
  folder,
  sizes,
  story,
}: ShotsOptions) =>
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
    const ids = chosen(listed, story);
    if (ids.length === 0)
      return yield* new ShotsRefused({
        message:
          listed.length === 0
            ? 'The app has no Stories: it must run in fake mode.'
            : `No Story is named ${story}.`,
      });

    const missed: Array<Missed> = [];
    let pictures = 0;

    const take = (tab: Tab, size: Size, id: string) => {
      const miss = (why: string) =>
        Effect.sync(() => void missed.push({ size, story: id, why }));
      return Effect.gen(function* () {
        const { failure } = yield* tab.play(id);
        if (failure !== null)
          return yield* miss(`${failure.reason} (at ${failure.story})`);
        const file = path.join(folder, size, `${id}.png`);
        yield* files.makeDirectory(path.dirname(file), { recursive: true });
        yield* files.writeFile(file, yield* tab.picture);
        pictures++;
      }).pipe(
        Effect.timeoutOrElse({
          duration: ONE_WITHIN,
          orElse: () =>
            Effect.fail(
              new TabLost({ message: `not done within ${ONE_WITHIN}` }),
            ),
        }),
        Effect.catchTag('StoryRefused', ({ reason }) => miss(reason)),
        Effect.catchTag('TabLost', (lost) =>
          Effect.andThen(miss(lost.message), Effect.fail(lost)),
        ),
      );
    };

    const work = (size: Size, left: Array<string>) =>
      Effect.gen(function* () {
        const tab = yield* tabs.open(size);
        while (left.length > 0) yield* take(tab, size, left.shift()!);
      }).pipe(
        Effect.scoped,
        Effect.catchTag('TabLost', () => Effect.void),
        Effect.repeat({ while: () => left.length > 0 }),
      );

    for (const size of sizes) {
      const left = [...ids];
      yield* Effect.all(
        Array.from({ length: Math.min(atOnce, ids.length) }, () =>
          work(size, left),
        ),
        { concurrency: 'unbounded', discard: true },
      );
    }
    return { pictures, missed } satisfies Taken;
  });
