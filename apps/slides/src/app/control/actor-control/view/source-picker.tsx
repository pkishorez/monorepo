import { Check, ShieldAlert } from 'lucide-react';
import { Button } from '../../../view/shared/index.ts';
import type {
  Permission,
  SourceInfo,
} from '../../../services/sources/contract/index.ts';

export function SourceTile({
  source,
  watched,
  live = false,
  onClick,
  label,
}: {
  readonly source: Pick<SourceInfo, 'app' | 'title' | 'thumbnail' | 'icon'>;
  readonly watched: boolean;
  readonly live?: boolean;
  readonly onClick: () => void;
  readonly label: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={watched}
      aria-label={label}
      className="group flex min-w-0 flex-col gap-1.5 rounded-lg p-1.5 text-left transition-colors duration-100 hover:bg-surface active:scale-[0.98]"
    >
      <span
        className={`relative block aspect-[16/10] w-full overflow-hidden rounded-md bg-sunken transition-shadow duration-150 ${
          live
            ? 'shadow-[0_0_0_2px_var(--color-live)]'
            : watched
              ? 'shadow-[0_0_0_2px_var(--color-spot)]'
              : 'shadow-[0_0_0_1px_var(--color-line)] group-hover:shadow-[0_0_0_1px_var(--color-line-strong)]'
        }`}
      >
        {source.thumbnail && (
          <img
            src={source.thumbnail}
            alt=""
            draggable={false}
            className="size-full object-cover"
          />
        )}
        {watched && (
          <span className="absolute top-1.5 right-1.5 grid size-5 place-items-center rounded-full bg-spot text-spot-ink shadow-[0_1px_3px_oklch(0_0_0/0.5)]">
            <Check className="size-3" strokeWidth={3} />
          </span>
        )}
      </span>
      <span className="flex min-w-0 items-center gap-1.5 px-0.5">
        {source.icon && (
          <img src={source.icon} alt="" className="size-3.5 shrink-0" />
        )}
        <span className="min-w-0 truncate text-[12px] font-medium text-ink-soft group-hover:text-ink">
          {source.app}
        </span>
      </span>
      <span className="-mt-1 truncate px-0.5 text-[11.5px] text-ink-faint">
        {source.title || '\u00a0'}
      </span>
    </button>
  );
}

export function SourcePicker({
  groups,
  permission,
  isWatched,
  onToggle,
  onSettings,
}: {
  readonly groups: ReadonlyArray<{
    readonly app: string;
    readonly sources: ReadonlyArray<SourceInfo>;
  }> | null;
  readonly permission: Permission;
  readonly isWatched: (id: string) => boolean;
  readonly onToggle: (source: SourceInfo) => void;
  readonly onSettings: () => void;
}) {
  if (permission === 'denied')
    return (
      <div className="m-3 rounded-lg bg-surface p-4 shadow-[inset_0_0_0_1px_var(--color-line)]">
        <ShieldAlert className="size-5 text-spot" />
        <h3 className="mt-3 text-[13.5px] font-semibold text-ink">
          Allow Screen Recording
        </h3>
        <p className="mt-1 text-[12.5px] leading-relaxed text-ink-soft">
          Slides needs it to see your windows. Turn it on for Slides (or
          Electron, while developing), then come back.
        </p>
        <Button
          size="sm"
          variant="primary"
          className="mt-3"
          onClick={onSettings}
        >
          Open System Settings
        </Button>
      </div>
    );
  if (groups === null)
    return (
      <div className="grid grid-cols-2 gap-2 p-3">
        {[0, 1, 2, 3].map((index) => (
          <div
            key={index}
            className="aspect-[16/10] animate-pulse rounded-md bg-surface"
          />
        ))}
      </div>
    );
  if (groups.length === 0)
    return (
      <p className="px-2.5 py-3 text-[12.5px] text-ink-faint">
        Every open window is already here.
      </p>
    );
  return (
    <div className="grid grid-cols-2 gap-1 pt-1">
      {groups.flatMap(({ sources }) =>
        sources.map((source) => (
          <SourceTile
            key={source.id}
            source={source}
            watched={isWatched(source.id)}
            onClick={() => onToggle(source)}
            label={`${isWatched(source.id) ? 'Stop watching' : 'Watch'} ${source.app}: ${source.title}`}
          />
        )),
      )}
    </div>
  );
}
