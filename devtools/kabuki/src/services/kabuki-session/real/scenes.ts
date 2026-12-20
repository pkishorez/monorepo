import { Effect } from 'effect';
import { Scene } from '@kestack/kabuki/fake';
import type { FakeWorld } from '@kestack/kabuki/fake';
import type { AppRuntime } from '@kestack/kabuki/app/types';
import { SceneRefused } from '../../../server/rpc/session/contract/index.ts';
import type {
  ListedScene,
  PlayAsked,
} from '../../../server/rpc/session/contract/index.ts';
import { runtimeOf } from './running.ts';

export const scenesOf = (
  world: FakeWorld | undefined,
): Effect.Effect<ReadonlyArray<ListedScene>> =>
  Effect.sync(() => (world ? Scene.list(world) : []));

export const playOf = (
  app: AppRuntime,
  world: FakeWorld | undefined,
  { id }: PlayAsked,
) =>
  Effect.gen(function* () {
    if (!world)
      return yield* new SceneRefused({
        id,
        reason: 'This app runs no FakeWorld',
      });
    const listed = Scene.list(world);
    if (listed.length === 0)
      return yield* new SceneRefused({
        id,
        reason: 'This app has no Scenes: its FakeWorld was given none',
      });
    if (!listed.some((one) => one.id === id))
      return yield* new SceneRefused({
        id,
        reason: `No Scene has the id ${id}`,
      });
    yield* runtimeOf(app);
    return yield* Scene.play(Scene.stage(app, world), id);
  });
