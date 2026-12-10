import { Effect, Layer, Schema, Stream, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import { DeckEntry } from '../../../logic/shared/index.ts';
import { Decks } from '../contract/index.ts';

const FolderState = Schema.Struct({ decks: Schema.Array(DeckEntry) });

type FolderState = typeof FolderState.Type;

const deckNamed = (id: string, title: string, at: number): DeckEntry => ({
  id,
  title,
  description: '',
  path: `/Users/you/.local/share/kestack/slides/${id}`,
  changedAt: at,
  builtAt: at,
});

export const folder = Fake.make({
  name: 'folder',
  state: FolderState,
  initial: { decks: [] },
  controls: {
    AddDeck: Fake.control(
      FolderState,
      Schema.Struct({ id: Schema.String, title: Schema.String }),
      ({ id, title }, state) =>
        SubscriptionRef.update(state, (was) => ({
          decks: [deckNamed(id, title, was.decks.length + 1), ...was.decks],
        })),
    ),
    RemoveDeck: Fake.control(
      FolderState,
      Schema.Struct({ id: Schema.String }),
      ({ id }, state) =>
        SubscriptionRef.update(state, (was) => ({
          decks: was.decks.filter((deck) => deck.id !== id),
        })),
    ),
  },
  layer: (state) =>
    Layer.succeed(Decks)({
      folder: '/Users/you/.local/share/kestack/slides',
      watch: SubscriptionRef.changes(state).pipe(
        Stream.map(({ decks }) => decks),
      ),
      reveal: () => Effect.void,
      copyPath: () => Effect.void,
    }),
});
