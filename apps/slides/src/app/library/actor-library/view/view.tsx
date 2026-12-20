import { useState } from 'react';
import { AppWindow, Bot, Copy, FolderOpen } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Button } from '../../../view/shared/index.ts';
import type { LibraryShape } from '../shape.ts';
import { countDecks, filterDecks, type DeckFilter } from '../shared/index.ts';
import { DeckCard } from './deck-card.tsx';

const shortPath = (path: string) => path.replace(/^\/Users\/[^/]+/, '~');

const FILTERS: ReadonlyArray<{
  readonly id: DeckFilter;
  readonly label: string;
}> = [
  { id: 'all', label: 'All' },
  { id: 'ready', label: 'Ready' },
  { id: 'build', label: 'Needs a build' },
];

export function Body({ root, model, send }: ViewPropsOf<typeof LibraryShape>) {
  const { decks, folder, problem } = model;
  const [filter, setFilter] = useState<DeckFilter>('all');
  const counts = countDecks(decks ?? []);
  const shown = filterDecks(decks ?? [], filter);

  return (
    <div {...root} className="flex h-full flex-col">
      <header className="drag shrink-0 px-8 pt-11 pb-5">
        <div className="flex items-end justify-between gap-6">
          <div className="min-w-0">
            <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-ink">
              Slides
            </h1>
            <p className="mt-1 text-[13px] text-ink-faint">
              Pick a Deck to present, or share windows on their own.
            </p>
          </div>
          <Button
            icon={<AppWindow className="size-4" />}
            onClick={() => send({ _tag: 'Opened', deck: null })}
          >
            Share windows only
          </Button>
        </div>

        <div className="no-drag mt-5 flex items-center gap-3 rounded-xl bg-surface py-2.5 pr-2.5 pl-3.5 shadow-[inset_0_0_0_1px_var(--color-line)]">
          <Bot className="size-4 shrink-0 text-spot" />
          <p className="min-w-0 flex-1 text-[12.5px] leading-snug text-ink-soft">
            Agents write and build the Decks. Open this folder in your agent and
            ask for a talk; it shows up here once built.
          </p>
          <button
            type="button"
            onClick={() => send({ _tag: 'Revealed', path: folder })}
            title="Show in Finder"
            className="inline-flex max-w-[260px] min-w-0 items-center gap-1.5 rounded-md px-2 py-1 text-ink-faint transition-colors hover:bg-raised hover:text-ink-soft"
          >
            <FolderOpen className="size-3.5 shrink-0" />
            <span className="truncate font-mono text-[11.5px]">
              {shortPath(folder)}
            </span>
          </button>
          <Button
            size="sm"
            icon={<Copy className="size-3.5" />}
            onClick={() => send({ _tag: 'Copied', path: folder })}
          >
            Copy path
          </Button>
        </div>

        {decks !== null && decks.length > 0 && (
          <div
            role="tablist"
            aria-label="Show"
            className="no-drag mt-5 inline-flex gap-1 rounded-lg bg-sunken p-1 shadow-[inset_0_0_0_1px_var(--color-line)]"
          >
            {FILTERS.map((each) => (
              <button
                key={each.id}
                type="button"
                role="tab"
                aria-selected={filter === each.id}
                onClick={() => setFilter(each.id)}
                className={`inline-flex h-7 items-center gap-1.5 rounded-md px-3 text-[12.5px] font-medium transition-colors duration-150 ease-out ${filter === each.id ? 'bg-raised text-ink shadow-[inset_0_0_0_1px_var(--color-line-strong)]' : 'text-ink-faint hover:text-ink-soft'}`}
              >
                {each.label}
                <span className="tabular text-[11px] text-ink-faint">
                  {counts[each.id]}
                </span>
              </button>
            ))}
          </div>
        )}
      </header>

      {problem && (
        <div className="mx-8 mb-4 rounded-lg bg-[oklch(0.67_0.2_25/0.1)] px-4 py-3 text-[13px] text-[oklch(0.82_0.11_25)] shadow-[inset_0_0_0_1px_oklch(0.67_0.2_25/0.3)]">
          The Decks folder can’t be read right now: {problem}
        </div>
      )}

      <main className="min-h-0 flex-1 overflow-y-auto px-8 pt-1 pb-10">
        {decks === null ? (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-x-6 gap-y-9">
            {[0, 1, 2].map((index) => (
              <div
                key={index}
                className="aspect-video animate-pulse rounded-xl bg-surface"
              />
            ))}
          </div>
        ) : decks.length === 0 ? (
          <div className="mx-auto mt-20 flex max-w-sm flex-col items-center text-center">
            <h2 className="text-[17px] font-semibold text-ink">No decks yet</h2>
            <p className="mt-2 text-[13.5px] leading-relaxed text-ink-soft">
              Point an agent at the folder above and ask for a talk. It makes
              the Deck, builds it, and it shows up here.
            </p>
          </div>
        ) : shown.length === 0 ? (
          <p className="mt-16 text-center text-[13px] text-ink-faint">
            {filter === 'ready'
              ? 'Nothing is built yet.'
              : 'Every Deck is built and current.'}
          </p>
        ) : (
          <div className="grid grid-cols-[repeat(auto-fill,minmax(260px,1fr))] gap-x-6 gap-y-9">
            {shown.map((deck) => (
              <DeckCard
                key={deck.id}
                deck={deck}
                onOpen={() => send({ _tag: 'Opened', deck: deck.id })}
                onReveal={() => send({ _tag: 'Revealed', path: deck.path })}
                onCopy={() => send({ _tag: 'Copied', path: deck.path })}
              />
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
