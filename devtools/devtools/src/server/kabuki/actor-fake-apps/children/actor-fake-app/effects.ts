import { Effect, Stream } from 'effect';
import type { SelfOf } from '@kestack/kabuki/types';

import {
  ShotsError,
  sizes,
  type ShotSize,
} from '../../../../rpc/contract/index.js';
import { FakeBuilds } from '../../../services/fake-builds/contract/index.js';
import {
  Shots,
  type ShotEvent,
} from '../../../services/shots/contract/index.js';
import type { FakeAppShape } from './shape.js';

type Self = SelfOf<typeof FakeAppShape>;

interface Wanted {
  readonly sizes: ReadonlyArray<ShotSize>;
  readonly scene?: string | undefined;
  readonly alone?: boolean;
  readonly atOnce?: number | undefined;
  readonly scale?: number | undefined;
}

const refused = ({ message }: { readonly message: string }) =>
  new ShotsError({ message });

const takeInto = (self: Self, wanted: Wanted & { readonly folder: string }) =>
  Stream.unwrap(
    Effect.gen(function* () {
      const shots = yield* Shots;
      const { model } = yield* self.get;
      return shots.take({
        url: model.app.url,
        scene: undefined,
        alone: false,
        atOnce: undefined,
        scale: undefined,
        ...wanted,
      });
    }),
  );

const takeAndKeep = (self: Self, wanted: Wanted) => {
  const keep = (event: ShotEvent) => {
    if (event._tag === 'Listed')
      return self.send({
        _tag: 'Listed',
        scenes: event.scenes,
        sizes: wanted.sizes,
        all: wanted.scene === undefined,
      });
    const { scene, size } = event;
    return self.send({
      _tag: 'Pictured',
      scene,
      size,
      shot:
        event._tag === 'Taken'
          ? { _tag: 'Taken', file: event.picture, at: Date.now() }
          : { _tag: 'Missed', reason: event.run.failure ?? 'No picture' },
    });
  };
  return Stream.unwrap(
    Effect.map(self.get, ({ model }) =>
      takeInto(self, { ...wanted, folder: `${model.app.folder}/.shots` }),
    ),
  ).pipe(Stream.tap(keep));
};

export const getScenes = (self: Self) =>
  Effect.gen(function* () {
    const shots = yield* Shots;
    const { model } = yield* self.get;
    return yield* Effect.mapError(
      shots.scenes({ url: model.app.url }),
      refused,
    );
  });

export const takeShots = (
  self: Self,
  {
    scene,
    scale,
    tabs,
    saveTo,
    ...given
  }: {
    readonly scene?: string;
    readonly sizes?: ReadonlyArray<ShotSize>;
    readonly scale?: number;
    readonly tabs?: number;
    readonly saveTo?: string;
  },
) => {
  const wanted = { sizes: given.sizes ?? sizes, scene, atOnce: tabs, scale };
  return (
    saveTo === undefined
      ? takeAndKeep(self, wanted).pipe(
          Stream.ensuring(self.send({ _tag: 'Left' })),
        )
      : takeInto(self, { ...wanted, folder: saveTo })
  ).pipe(Stream.mapError(refused), Stream.toQueue({ capacity: 'unbounded' }));
};

export const keepFiles = (self: Self) =>
  Effect.gen(function* () {
    const builds = yield* FakeBuilds;
    const { model } = yield* self.get;
    yield* Effect.never.pipe(Effect.ensuring(builds.discard(model.files)));
  });

export const listScenes = (self: Self) =>
  Effect.gen(function* () {
    const shots = yield* Shots;
    const { model } = yield* self.get;
    const scenes = yield* shots.scenes({ url: model.app.url });
    yield* self.send(
      scenes.length === 0
        ? {
            _tag: 'NotListed',
            reason: 'The app has no Scenes: it must run in fake mode.',
          }
        : { _tag: 'Listed', scenes, sizes: [], all: true },
    );
  }).pipe(
    Effect.catch(({ message }) =>
      self.send({ _tag: 'NotListed', reason: message }),
    ),
    Effect.catchDefect((defect) =>
      self.send({
        _tag: 'NotListed',
        reason: `DevTools broke while finding its Scenes: ${defect}`,
      }),
    ),
  );

export const take = (self: SelfOf<typeof FakeAppShape, 'Taking'>) =>
  Effect.gen(function* () {
    const { state } = yield* self.get;
    const refused = yield* takeAndKeep(self, {
      sizes,
      scene: state.scene ?? undefined,
      alone: state.alone,
    }).pipe(
      Stream.runDrain,
      Effect.as(null),
      Effect.catch(({ message }) => Effect.succeed(message)),
      Effect.catchDefect((defect) =>
        Effect.succeed(`DevTools broke while taking them: ${defect}`),
      ),
    );
    yield* self.send({ _tag: 'Ended', refused });
  });
