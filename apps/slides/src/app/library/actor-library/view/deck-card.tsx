import { Copy, FolderOpen, Play } from 'lucide-react';
import { DeckFrame } from '../../../view/shared/index.ts';
import type { DeckEntry } from '../../../services/decks/contract/index.ts';
import { deckState, type DeckState } from '../logic/shared/index.ts';

const ago = (at: number) => {
  const seconds = Math.max(0, (Date.now() - at) / 1000);
  if (seconds < 60) return 'just now';
  if (seconds < 3600) return `${Math.floor(seconds / 60)} min ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)} h ago`;
  return new Date(at).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
};

function Badge({ state }: { readonly state: DeckState }) {
  if (state === 'built') return null;
  return (
    <span
      className={`absolute top-3 left-3 inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-[11.5px] font-medium backdrop-blur-md ${
        state === 'stale'
          ? 'bg-[oklch(0.25_0.04_78/0.8)] text-spot shadow-[inset_0_0_0_1px_oklch(0.83_0.145_78/0.35)]'
          : 'bg-[oklch(0.22_0.005_270/0.85)] text-ink-soft shadow-[inset_0_0_0_1px_var(--color-line-strong)]'
      }`}
    >
      <span
        className={`size-1.5 rounded-full ${state === 'stale' ? 'bg-spot' : 'bg-ink-faint'}`}
      />
      {state === 'stale' ? 'Changed since its build' : 'Not built yet'}
    </span>
  );
}

export function DeckCard({
  deck,
  onOpen,
  onReveal,
  onCopy,
}: {
  readonly deck: DeckEntry;
  readonly onOpen: () => void;
  readonly onReveal: () => void;
  readonly onCopy: () => void;
}) {
  const state = deckState(deck);
  return (
    <article className="group/card relative flex flex-col gap-3">
      {state === 'unbuilt' ? (
        <div className="relative grid aspect-video w-full place-items-center overflow-hidden rounded-xl bg-[repeating-linear-gradient(135deg,var(--color-sunken)_0_14px,oklch(0.145_0.004_270)_14px_28px)] px-10 text-center shadow-[0_0_0_1px_var(--color-line)]">
          <Badge state={state} />
          <p className="max-w-[300px] text-[12.5px] leading-relaxed text-ink-faint">
            The app plays only built Decks. Ask the agent to run{' '}
            <code className="rounded bg-raised px-1.5 py-0.5 font-mono text-[11.5px] text-ink-soft">
              ./deck build {deck.id}
            </code>
          </p>
        </div>
      ) : (
        <button
          type="button"
          onClick={onOpen}
          aria-label={`Present ${deck.title}`}
          className="relative aspect-video w-full overflow-hidden rounded-xl bg-sunken shadow-[0_0_0_1px_var(--color-line),0_12px_32px_-16px_oklch(0_0_0/0.7)] transition-[box-shadow,scale] duration-200 ease-[var(--ease-out-strong)] hover:shadow-[0_0_0_1px_var(--color-line-strong),0_22px_44px_-18px_oklch(0_0_0/0.85)] active:scale-[0.99]"
        >
          <DeckFrame
            deck={deck.id}
            mode="thumb"
            version={deck.builtAt ?? 0}
            className="absolute inset-0"
          />
          <span className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_top,oklch(0_0_0/0.55),transparent_55%)] opacity-0 transition-opacity duration-200 ease-out group-hover/card:opacity-100 group-focus-within/card:opacity-100" />
          <span className="pointer-events-none absolute right-3 bottom-3 inline-flex h-8 translate-y-1 items-center gap-1.5 rounded-lg bg-spot px-3 text-[12.5px] font-semibold text-spot-ink opacity-0 shadow-[0_4px_12px_oklch(0_0_0/0.4)] transition-[opacity,translate] duration-200 ease-[var(--ease-out-strong)] group-hover/card:translate-y-0 group-hover/card:opacity-100 group-focus-within/card:translate-y-0 group-focus-within/card:opacity-100">
            <Play className="size-3" fill="currentColor" />
            Present
          </span>
          <Badge state={state} />
          <span className="pointer-events-none absolute inset-0 rounded-xl shadow-[inset_0_0_0_1px_oklch(1_0_0/0.06)]" />
        </button>
      )}
      <div className="flex items-start justify-between gap-3 px-0.5">
        <div className="min-w-0">
          <h2 className="truncate text-[14px] font-semibold text-ink">
            {deck.title}
          </h2>
          <p className="mt-0.5 line-clamp-2 text-[12.5px] leading-snug text-ink-faint">
            {deck.description || deck.id}
          </p>
          <p className="tabular mt-1.5 text-[11.5px] text-ink-faint">
            {deck.builtAt === null
              ? `Edited ${ago(deck.changedAt)}`
              : `Built ${ago(deck.builtAt)}`}
          </p>
        </div>
        <div className="flex shrink-0 gap-0.5 opacity-0 transition-opacity duration-150 group-focus-within/card:opacity-100 group-hover/card:opacity-100">
          <button
            type="button"
            title="Copy folder path"
            aria-label="Copy folder path"
            onClick={onCopy}
            className="grid size-7 place-items-center rounded-md text-ink-faint hover:bg-raised hover:text-ink"
          >
            <Copy className="size-3.5" />
          </button>
          <button
            type="button"
            title="Show in Finder"
            aria-label="Show in Finder"
            onClick={onReveal}
            className="grid size-7 place-items-center rounded-md text-ink-faint hover:bg-raised hover:text-ink"
          >
            <FolderOpen className="size-3.5" />
          </button>
        </div>
      </div>
    </article>
  );
}
