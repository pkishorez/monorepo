import { Effect } from 'effect';
import { Scene } from '@kestack/kabuki/fake';
import type { FakeWorld } from '@kestack/kabuki/fake';
import type { AppRuntime } from '@kestack/kabuki/app/types';
import { SceneRefused } from '../../../../server/rpc/session/contract/index.ts';
import type {
  ListedScene,
  PlayAsked,
} from '../../../../server/rpc/session/contract/index.ts';
import { runtimeOf } from '../app/time/running.ts';

const PATIENCE = 8000;

const inAppOf = (world: FakeWorld | undefined) =>
  world ? Scene.list(world).filter(({ kind }) => kind === 'app') : [];

export const scenesOf = (
  world: FakeWorld | undefined,
): Effect.Effect<ReadonlyArray<ListedScene>> =>
  Effect.sync(() => inAppOf(world));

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
    const all = Scene.list(world);
    if (all.some((one) => one.id === id && one.kind === 'isolated'))
      return yield* new SceneRefused({
        id,
        reason:
          'An isolated Scene mounts one Actor alone, without the app around it, so it plays only headless, in a test',
      });
    const listed = inAppOf(world);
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
    return yield* Scene.play(Scene.stage(app, world), id, {
      timeout: PATIENCE,
    });
  });
