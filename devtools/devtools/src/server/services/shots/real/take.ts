import { Effect, FileSystem, Path } from 'effect';
import type { Report } from '@kestack/devtools-kabuki/devtools';

import {
  ShotsRefused,
  type NamedScene,
  type Run,
  type ShotEvent,
  type ShotSize,
} from '../contract/index.js';
import { TabLost } from './tab.js';
import type { Tab, Tabs } from './tab.js';

const ONE_WITHIN = '10 seconds';

export interface TakeOptions {
  readonly tabs: Tabs;
  readonly atOnce: number;
  readonly folder: string;
  readonly sizes: ReadonlyArray<ShotSize>;
  readonly scene: string | undefined;
  readonly alone: boolean;
  readonly tell: (happened: ShotEvent) => Effect.Effect<void>;
}

export const listedBy = (tabs: Tabs, size: ShotSize) =>
  Effect.flatMap(tabs.open(size), (tab) => tab.scenes).pipe(
    Effect.scoped,
    Effect.catchTag('TabLost', ({ message }) =>
      Effect.fail(new ShotsRefused({ message })),
    ),
  );

const chosen = (
  listed: ReadonlyArray<NamedScene>,
  { scene, alone }: Pick<TakeOptions, 'scene' | 'alone'>,
) =>
  listed.filter(({ id }) =>
    alone
      ? id === scene
      : scene === undefined || `/${id}/`.includes(`/${scene}/`),
  );

const runOf = ({ scenes, failure }: Report): Run => ({
  steps: scenes.flatMap(({ name, steps, expect }) => [
    ...steps.map(({ label, ok, reason }) => ({
      scene: name,
      label,
      ok,
      reason: reason ?? null,
    })),
    ...(expect === 'none'
      ? []
      : [
          {
            scene: name,
            label: 'expect',
            ok: expect === 'held',
            reason: expect === 'held' ? null : expect,
          },
        ]),
  ]),
  failure: failure === null ? null : `${failure.reason} (at ${failure.scene})`,
});

const sizesOf = (
  worker: number,
  workers: number,
  sizes: ReadonlyArray<ShotSize>,
) =>
  workers >= sizes.length
    ? [sizes[worker % sizes.length]!]
    : sizes.filter((_, at) => at % workers === worker);

export const takeShots = ({
  tabs,
  atOnce,
  folder,
  sizes,
  scene,
  alone,
  tell,
}: TakeOptions) =>
  Effect.gen(function* () {
    const files = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const listed = yield* listedBy(tabs, sizes[0] ?? 'mobile');
    const scenes = chosen(listed, { scene, alone });
    if (scenes.length === 0)
      return yield* new ShotsRefused({
        message:
          listed.length === 0
            ? 'The app has no Scenes: it must run in fake mode.'
            : `No Scene is named ${scene}.`,
      });
    yield* tell({
      _tag: 'Listed',
      scenes: scenes.map(({ id, name, depth, kind }) => ({
        id,
        name,
        depth,
        kind: kind ?? 'app',
      })),
    });

    const take = (tab: Tab, size: ShotSize, id: string) => {
      const file = path.join(folder, size, `${id}.png`);
      const missed = (run: Run) =>
        files
          .remove(file, { force: true })
          .pipe(
            Effect.ignore,
            Effect.andThen(tell({ _tag: 'Missed', scene: id, size, run })),
          );
      const never = (failure: string) => missed({ steps: [], failure });
      return Effect.gen(function* () {
        const run = runOf(yield* tab.play(id));
        if (run.failure !== null) return yield* missed(run);
        yield* tab.settled;
        const picture = yield* tab.picture;
        yield* files.makeDirectory(path.dirname(file), { recursive: true });
        yield* files.writeFile(file, picture);
        yield* tell({
          _tag: 'Taken',
          scene: id,
          size,
          picture: file,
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
        Effect.catchTag('SceneRefused', ({ reason }) => never(reason)),
        Effect.catchTag('PlatformError', ({ message }) => never(message)),
        Effect.catchTag('TabLost', (lost) =>
          never(lost.message).pipe(
            Effect.andThen(tab.drop),
            Effect.andThen(Effect.fail(lost)),
          ),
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

    const left = new Map(
      sizes.map((size) => [size, scenes.map(({ id }) => id)]),
    );
    const workers = Math.min(atOnce, scenes.length * sizes.length);
    yield* Effect.forEach(
      Array.from({ length: workers }, (_, at) => sizesOf(at, workers, sizes)),
      (some) =>
        Effect.forEach(some, (size) => work(size, left.get(size)!), {
          discard: true,
        }),
      { concurrency: 'unbounded', discard: true },
    );
  });
