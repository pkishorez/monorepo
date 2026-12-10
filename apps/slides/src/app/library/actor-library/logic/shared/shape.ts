import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Decks } from '../../../../services/decks/contract/index.ts';
import { Windows } from '../../../../services/windows/contract/index.ts';
import { DeckEntry } from '../../../../logic/shared/index.ts';

export const LibraryShape = Actor.define('Library', {
  description: 'Every Deck in the Decks folder, and the way into a Show.',
  requires: [Decks, Windows],
  model: {
    decks: Schema.NullOr(Schema.Array(DeckEntry)),
    folder: Schema.String,
    problem: Schema.NullOr(Schema.String),
  },
  message: {
    Located: { folder: Schema.String },
    Listed: { decks: Schema.Array(DeckEntry) },
    Unreachable: { reason: Schema.String },
    Opened: Schema.Struct({ deck: Schema.NullOr(Schema.String) }).annotate({
      description:
        'Set up a Show for one Deck, or for windows alone when the deck is null',
    }),
    Revealed: Schema.Struct({ path: Schema.String }).annotate({
      description: 'Show a folder in Finder',
    }),
    Copied: Schema.Struct({ path: Schema.String }).annotate({
      description: 'Copy a folder path, to hand it to an agent',
    }),
  },
});
