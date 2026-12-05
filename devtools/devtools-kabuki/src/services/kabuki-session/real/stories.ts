import { Effect } from 'effect';
import { Story } from '@kestack/kabuki/fake';
import type { FakeWorld } from '@kestack/kabuki/fake';
import type { AppRuntime } from '@kestack/kabuki/react/types';
import { StoryRefused } from '../../../server/rpc/session/contract/index.ts';
import type {
  ListedStory,
  PlayAsked,
} from '../../../server/rpc/session/contract/index.ts';
import { runtimeOf } from './running.ts';

export const storiesOf = (
  world: FakeWorld | undefined,
): Effect.Effect<ReadonlyArray<ListedStory>> =>
  Effect.sync(() => (world ? Story.list(world.stories) : []));

export const playOf = (
  app: AppRuntime,
  world: FakeWorld | undefined,
  { id }: PlayAsked,
) =>
  Effect.gen(function* () {
    if (!world)
      return yield* new StoryRefused({
        id,
        reason: 'This app runs no FakeWorld',
      });
    const listed = Story.list(world.stories);
    if (listed.length === 0)
      return yield* new StoryRefused({
        id,
        reason: 'This app has no Stories: its FakeWorld was given none',
      });
    if (!listed.some((one) => one.id === id))
      return yield* new StoryRefused({
        id,
        reason: `No Story has the id ${id}`,
      });
    yield* runtimeOf(app);
    return yield* Story.play(Story.stage(app, world), id);
  });
