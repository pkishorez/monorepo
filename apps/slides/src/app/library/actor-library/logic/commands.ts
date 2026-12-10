import { Effect, Schema } from 'effect';
import { Command } from '@kestack/kabuki';
import { Decks } from '../../../services/decks/contract/index.ts';
import { Windows } from '../../../services/windows/contract/index.ts';

export const openShow = Command.make('openShow', {
  args: Schema.Struct({ deck: Schema.NullOr(Schema.String) }),
  run: ({ deck }) =>
    Effect.gen(function* () {
      yield* (yield* Windows).openControl(deck);
    }),
});

export const reveal = Command.make('reveal', {
  args: Schema.Struct({ path: Schema.String }),
  run: ({ path }) =>
    Effect.gen(function* () {
      yield* (yield* Decks).reveal(path);
    }),
});

export const copyPath = Command.make('copyPath', {
  args: Schema.Struct({ path: Schema.String }),
  run: ({ path }) =>
    Effect.gen(function* () {
      yield* (yield* Decks).copyPath(path);
    }),
});
