import { Effect, Layer } from 'effect';
import { FakeWorld } from '@kestack/kabuki/fake';
import { IDB } from '@kestack/std-toolkit/db/idb';
import { Databases } from '../contract/index.ts';

export const databasesLayer = Layer.unwrap(
  Effect.map(FakeWorld.Playing, (playing) =>
    IDB.under(Databases, playing ? 'connect-story' : 'connect-fake', {
      fresh: playing,
      tidy: true,
    }),
  ),
);
