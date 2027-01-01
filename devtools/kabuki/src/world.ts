import { Effect, Layer } from 'effect';
import { FakeWorld } from '@kestack/kabuki/fake';
import { flows } from './actor-overlay/flows/index.ts';
import { flowNotes } from './services/flow-notes/fake/index.ts';
import { session } from './services/kabuki-session/fake/index.ts';
import { Page } from './services/page/contract/index.ts';

export const world = FakeWorld.make([session, flowNotes], { flows });

export const layer = Layer.merge(
  world.layer,
  Layer.succeed(Page)({ keep: () => Effect.void }),
);
