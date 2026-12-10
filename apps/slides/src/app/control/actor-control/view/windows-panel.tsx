import { useEffect, useState } from 'react';
import { ChevronDown, Plus, Presentation, RotateCw, X } from 'lucide-react';
import type { SourceInfo } from '../../../services/sources/contract/index.ts';
import type { Permission } from '../../../services/sources/contract/index.ts';
import { SourcePicker } from './source-picker.tsx';

interface WatchedRow {
  readonly id: string;
  readonly app: string;
  readonly title: string;
  readonly source: SourceInfo | null;
}

function Row({
  icon,
  label,
  detail,
  active,
  activeLabel,
  onPick,
  onRemove,
  muted = false,
  selected = false,
}: {
  readonly icon: React.ReactNode;
  readonly label: string;
  readonly detail: string;
  readonly selected?: boolean;
  readonly active: boolean;
  readonly activeLabel: string;
  readonly onPick?: (() => void) | undefined;
  readonly onRemove?: (() => void) | undefined;
  readonly muted?: boolean;
}) {
  return (
    <li className="group relative">
      <button
        type="button"
        disabled={onPick === undefined}
        onClick={onPick}
        className={`flex w-full items-center gap-3 rounded-lg py-2 pr-9 pl-2.5 text-left transition-colors duration-100 ${active || selected ? 'bg-raised' : 'enabled:hover:bg-surface'} ${selected ? 'shadow-[inset_0_0_0_1px_var(--color-line-strong)]' : ''} ${muted ? 'opacity-55' : ''}`}
      >
        <span className="grid size-7 shrink-0 place-items-center rounded-md bg-sunken shadow-[inset_0_0_0_1px_var(--color-line)]">
          {icon}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2">
            <span className="truncate text-[13px] font-medium text-ink">
              {label}
            </span>
            {active && (
              <span className="flex shrink-0 items-center gap-1 text-[11px] font-medium text-spot">
                <span className="size-1.5 rounded-full bg-spot" />
                {activeLabel}
              </span>
            )}
          </span>
          <span className="block truncate text-[11.5px] text-ink-faint">
            {detail}
          </span>
        </span>
      </button>
      {onRemove && (
        <button
          type="button"
          aria-label={`Stop watching ${label}`}
          title="Stop watching"
          onClick={onRemove}
          className="absolute top-1/2 right-1.5 grid size-6 -translate-y-1/2 place-items-center rounded-md text-ink-faint opacity-0 transition-opacity duration-100 group-focus-within:opacity-100 group-hover:opacity-100 hover:bg-raised hover:text-ink"
        >
          <X className="size-3.5" />
        </button>
      )}
    </li>
  );
}

export function WindowsPanel({
  playing,
  hasDeck,
  live,
  follow,
  watched,
  unwatched,
  permission,
  isWatched,
  onPick,
  onToggle,
  onSettings,
  reloading,
  onReload,
  selected,
}: {
  readonly selected: string | null;
  readonly reloading: boolean;
  readonly onReload: () => void;
  readonly playing: boolean;
  readonly hasDeck: boolean;
  readonly live: string | null;
  readonly follow: boolean;
  readonly watched: ReadonlyArray<WatchedRow>;
  readonly unwatched: ReadonlyArray<{
    readonly app: string;
    readonly sources: ReadonlyArray<SourceInfo>;
  }> | null;
  readonly permission: Permission;
  readonly isWatched: (id: string) => boolean;
  readonly onPick: (id: string | null) => void;
  readonly onToggle: (source: SourceInfo) => void;
  readonly onSettings: () => void;
}) {
  const [adding, setAdding] = useState(watched.length === 0);
  const picking = adding || (watched.length === 0 && !playing);

  useEffect(() => {
    window.addEventListener('focus', onReload);
    return () => window.removeEventListener('focus', onReload);
  }, [onReload]);

  return (
    <section className="flex min-h-0 flex-1 flex-col">
      <header className="flex items-end justify-between gap-3 px-4 pt-4 pb-2">
        <div className="min-w-0">
          <h2 className="text-[13px] font-semibold text-ink">
            {playing ? 'On the Stage' : 'Windows to show'}
          </h2>
          <p className="mt-0.5 text-[12px] leading-snug text-ink-faint">
            {playing
              ? follow
                ? 'Click into a watched window, or pick one here to show and frame it.'
                : 'Follow focus is off: pick here.'
              : 'The apps you’ll demo. Pick one to frame what the Stage shows.'}
          </p>
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
        <ul className="flex flex-col gap-0.5">
          {playing && hasDeck && (
            <Row
              icon={<Presentation className="size-3.5 text-ink-soft" />}
              label="Slides"
              detail="The Deck"
              active={live === null}
              activeLabel="Showing"
              onPick={() => onPick(null)}
            />
          )}
          {watched.map((each) => (
            <Row
              key={each.id}
              icon={
                each.source?.icon ? (
                  <img src={each.source.icon} alt="" className="size-4" />
                ) : (
                  <span className="text-[11px] font-semibold text-ink-soft">
                    {each.app.slice(0, 1)}
                  </span>
                )
              }
              label={each.app}
              detail={
                each.source === null
                  ? 'Not open now. It’s picked up again once it is.'
                  : each.title || 'Untitled window'
              }
              active={playing && live === each.id}
              activeLabel="Live"
              selected={selected === each.id}
              muted={each.source === null}
              onPick={() => onPick(each.id)}
              onRemove={() =>
                each.source
                  ? onToggle(each.source)
                  : onToggle({
                      id: each.id,
                      kind: 'window',
                      app: each.app,
                      title: each.title,
                      thumbnail: '',
                      icon: null,
                    })
              }
            />
          ))}
        </ul>

        <div className="mt-2 flex items-center gap-1">
          <button
            type="button"
            aria-expanded={picking}
            onClick={() => setAdding(!picking)}
            className="flex min-w-0 flex-1 items-center gap-2 rounded-lg px-2.5 py-2 text-[12.5px] font-medium text-ink-soft transition-colors duration-100 hover:bg-surface hover:text-ink"
          >
            <Plus className="size-3.5" />
            Add windows
            <ChevronDown
              className={`ml-auto size-3.5 text-ink-faint transition-transform duration-200 ease-[var(--ease-out-strong)] ${picking ? 'rotate-180' : ''}`}
            />
          </button>
          <button
            type="button"
            onClick={onReload}
            aria-busy={reloading}
            title="Read the open windows and displays again"
            className="flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-2 text-[12.5px] font-medium text-ink-soft transition-[background-color,color,scale] duration-150 ease-out hover:bg-surface hover:text-ink active:scale-[0.97]"
          >
            <RotateCw
              className={`size-3.5 ${reloading ? 'animate-spin motion-reduce:animate-none' : ''}`}
            />
            Reload
          </button>
        </div>
        {picking && (
          <SourcePicker
            groups={unwatched}
            permission={permission}
            isWatched={isWatched}
            onToggle={onToggle}
            onSettings={onSettings}
          />
        )}
      </div>
    </section>
  );
}
