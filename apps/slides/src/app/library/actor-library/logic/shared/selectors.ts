import type { DeckEntry } from '../../../../services/decks/contract/index.ts';

export type DeckState = 'built' | 'stale' | 'unbuilt';

export const deckState = (deck: DeckEntry): DeckState =>
  deck.builtAt === null
    ? 'unbuilt'
    : deck.builtAt < deck.changedAt
      ? 'stale'
      : 'built';

export type DeckFilter = 'all' | 'ready' | 'build';

const keeps: Record<DeckFilter, (state: DeckState) => boolean> = {
  all: () => true,
  ready: (state) => state === 'built',
  build: (state) => state !== 'built',
};

export const filterDecks = (
  decks: ReadonlyArray<DeckEntry>,
  filter: DeckFilter,
) => decks.filter((deck) => keeps[filter](deckState(deck)));

export const countDecks = (
  decks: ReadonlyArray<DeckEntry>,
): Record<DeckFilter, number> => ({
  all: decks.length,
  ready: filterDecks(decks, 'ready').length,
  build: filterDecks(decks, 'build').length,
});
