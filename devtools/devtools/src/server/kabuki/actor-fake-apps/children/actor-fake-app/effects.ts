import { Effect, Stream } from 'effect';
import type { SelfOf } from '@kestack/kabuki/types';

import {
  ShotsError,
  sizes,
  type ShotSize,
} from '../../../../rpc/contract/index.js';
import { FakeBuilds } from '../../../services/fake-builds/contract/index.js';
import { Shots } from '../../../services/shots/contract/index.js';
import type { FakeAppShape } from './shape.js';

type Self = SelfOf<typeof FakeAppShape>;

const refused = ({ message }: { readonly message: string }) =>
  new ShotsError({ message });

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
) =>
  Stream.unwrap(
    Effect.gen(function* () {
      const shots = yield* Shots;
      const { model } = yield* self.get;
      return shots.take({
        url: model.app.url,
        folder: saveTo ?? `${model.app.folder}/.shots`,
        sizes: given.sizes ?? sizes,
        scene,
        alone: false,
        atOnce: tabs,
        scale,
      });
    }),
  ).pipe(Stream.mapError(refused), Stream.toQueue({ capacity: 'unbounded' }));

export const keepFiles = (self: Self) =>
  Effect.gen(function* () {
    const builds = yield* FakeBuilds;
    const { model } = yield* self.get;
    yield* Effect.never.pipe(Effect.ensuring(builds.discard(model.files)));
  });
