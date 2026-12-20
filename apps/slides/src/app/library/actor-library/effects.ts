import { Effect, Schema, Stream } from 'effect';
import { Command } from '@kestack/kabuki';
import type { SelfOf } from '@kestack/kabuki/types';
import { Decks } from '../../services/decks/contract/index.ts';
import { Windows } from '../../services/windows/contract/index.ts';
import type { LibraryShape } from './shape.ts';

export const watchDecks = (self: SelfOf<typeof LibraryShape>) =>
  Effect.gen(function* () {
    const decks = yield* Decks;
    yield* self.send({ _tag: 'Located', folder: decks.folder });
    while (true) {
      yield* decks.watch.pipe(
        Stream.runForEach((list) => self.send({ _tag: 'Listed', decks: list })),
        Effect.catch((error) =>
          self.send({ _tag: 'Unreachable', reason: error.reason }),
        ),
      );
      yield* Effect.sleep('2 seconds');
    }
  });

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
