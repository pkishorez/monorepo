import { useEffect, useRef, useState } from 'react';
import { AppWindow, Check, ChevronsUpDown } from 'lucide-react';
import type { DeckEntry } from '../../../services/decks/contract/index.ts';

export function DeckSwitcher({
  deck,
  title,
  summary,
  decks,
  onSwitch,
}: {
  readonly deck: string | null;
  readonly title: string;
  readonly summary: string;
  readonly decks: ReadonlyArray<DeckEntry> | null;
  readonly onSwitch: (deck: string | null) => void;
}) {
  const [open, setOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const away = (event: PointerEvent) => {
      if (!box.current?.contains(event.target as Node)) setOpen(false);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('pointerdown', away);
    window.addEventListener('keydown', escape, true);
    return () => {
      window.removeEventListener('pointerdown', away);
      window.removeEventListener('keydown', escape, true);
    };
  }, [open]);

  const pick = (next: string | null) => {
    setOpen(false);
    onSwitch(next);
  };

  return (
    <div ref={box} className="no-drag relative flex min-w-0 flex-1">
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((was) => !was)}
        className="group -ml-2 flex max-w-[520px] min-w-0 items-center gap-2 rounded-lg px-2 py-1 text-left transition-colors duration-150 ease-out hover:bg-raised"
      >
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[14px] font-semibold text-ink">
            {title}
          </span>
          <span className="block truncate text-[12px] text-ink-faint">
            {summary}
          </span>
        </span>
        <ChevronsUpDown className="size-3.5 shrink-0 text-ink-faint transition-colors group-hover:text-ink-soft" />
      </button>
      <div
        role="listbox"
        aria-label="Deck for this Show"
        data-open={open || undefined}
        className="pointer-events-none absolute top-[calc(100%+6px)] left-[-8px] z-20 w-[340px] origin-top-left scale-[0.97] rounded-xl bg-raised p-1.5 opacity-0 shadow-[0_0_0_1px_var(--color-line-strong),0_24px_48px_-12px_oklch(0_0_0/0.7)] transition-[opacity,scale] duration-150 ease-[var(--ease-out-strong)] data-open:pointer-events-auto data-open:scale-100 data-open:opacity-100"
      >
        <p className="px-2.5 pt-1.5 pb-1 text-[11px] font-medium tracking-wide text-ink-faint uppercase">
          Play in this Show
        </p>
        <div className="max-h-[360px] overflow-y-auto">
          {decks === null && (
            <p className="px-2.5 py-2 text-[12.5px] text-ink-faint">
              Reading the Decks…
            </p>
          )}
          {(decks ?? []).map((each) => {
            const built = each.builtAt !== null;
            return (
              <button
                key={each.id}
                type="button"
                role="option"
                aria-selected={each.id === deck}
                disabled={!built}
                onClick={() => pick(each.id)}
                className="flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors duration-100 hover:bg-[oklch(0.28_0.006_270)] disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:bg-transparent"
              >
                <span className="mt-0.5 grid size-4 shrink-0 place-items-center text-spot">
                  {each.id === deck && (
                    <Check className="size-3.5" strokeWidth={2.5} />
                  )}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-medium text-ink">
                    {each.title}
                  </span>
                  <span className="block truncate text-[11.5px] text-ink-faint">
                    {built ? each.description || each.id : 'Not built yet'}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
        <div className="mt-1 border-t border-line pt-1">
          <button
            type="button"
            role="option"
            aria-selected={deck === null}
            onClick={() => pick(null)}
            className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-[13px] text-ink-soft transition-colors duration-100 hover:bg-[oklch(0.28_0.006_270)] hover:text-ink"
          >
            <span className="grid size-4 shrink-0 place-items-center text-spot">
              {deck === null ? (
                <Check className="size-3.5" strokeWidth={2.5} />
              ) : (
                <AppWindow className="size-3.5 text-ink-faint" />
              )}
            </span>
            Windows only, no slides
          </button>
        </div>
      </div>
    </div>
  );
}
