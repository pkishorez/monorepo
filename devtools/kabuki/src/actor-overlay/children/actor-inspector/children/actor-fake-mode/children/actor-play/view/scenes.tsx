import { CheckIcon, ChevronRightIcon, XIcon } from 'lucide-react';
import type { CSSProperties } from 'react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import { cn } from '@kestack/web-platform/ui/foundations';
import type { SceneMark, SceneRow } from '../shape.ts';

const PRESS =
  'touch-manipulation outline-offset-[-2px] transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:outline-ring';

function Mark({ mark }: { readonly mark: SceneMark }) {
  switch (mark) {
    case 'Going':
      return <Spinner label="Playing" />;
    case 'Passed':
      return (
        <CheckIcon
          aria-label="Passed"
          className="size-4 text-muted-foreground"
        />
      );
    case 'Failed':
      return <XIcon aria-label="Failed" className="size-4 text-destructive" />;
    case 'None':
      return null;
  }
}

function One({
  row: { id, name, actor, depth, isOpen, isLast, mark, why },
  isBusy,
  onGo,
  onFold,
}: {
  readonly row: SceneRow;
  readonly isBusy: boolean;
  readonly onGo: (id: string) => void;
  readonly onFold: (id: string, isOpen: boolean) => void;
}) {
  return (
    <li
      style={{ '--depth': depth } as CSSProperties}
      className="flex ps-[calc(var(--depth)*1rem)]"
    >
      {isOpen === null ? (
        <span aria-hidden className="w-9 shrink-0" />
      ) : (
        <button
          type="button"
          aria-expanded={isOpen}
          aria-label={`${isOpen ? 'Fold' : 'Unfold'} ${name}`}
          onClick={() => onFold(id, !isOpen)}
          className={cn(
            'relative grid w-9 shrink-0 place-items-center rounded-inset text-muted-foreground pointer-fine:hover:text-foreground',
            PRESS,
          )}
        >
          <ChevronRightIcon
            aria-hidden
            className={cn(
              'size-3.5 transition-transform duration-150 ease-out motion-reduce:transition-none',
              isOpen && 'rotate-90',
            )}
          />
        </button>
      )}
      <button
        type="button"
        aria-label={name}
        aria-current={isLast ? 'true' : undefined}
        disabled={isBusy}
        onClick={() => onGo(id)}
        className={cn(
          'flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-inset py-2 pe-3 text-left enabled:active:bg-foreground/6 pointer-fine:min-h-9 pointer-fine:py-1.5 pointer-fine:enabled:hover:bg-foreground/4',
          PRESS,
        )}
      >
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-control text-pretty">{name}</span>
          {actor !== null && (
            <span className="text-caption text-muted-foreground">{actor}</span>
          )}
          {why !== null && (
            <span className="text-caption wrap-anywhere text-destructive">
              {why}
            </span>
          )}
        </span>
        <span className="grid size-4 shrink-0 place-items-center">
          <Mark mark={mark} />
        </span>
      </button>
    </li>
  );
}

export function Scenes({
  rows,
  said,
  isBusy,
  canStop,
  onGo,
  onFold,
  onPlayAll,
  onStop,
}: {
  readonly rows: ReadonlyArray<SceneRow>;
  readonly said: string | null;
  readonly isBusy: boolean;
  readonly canStop: boolean;
  readonly onGo: (id: string) => void;
  readonly onFold: (id: string, isOpen: boolean) => void;
  readonly onPlayAll: () => void;
  readonly onStop: () => void;
}) {
  if (rows.length === 0) return null;
  return (
    <section aria-label="Scenes" className="flex flex-col gap-2">
      <div className="flex min-h-control items-center gap-3 px-4">
        <div className="flex min-w-0 flex-1 flex-col">
          <h3 className="text-label">Scenes</h3>
          <span
            role="status"
            className="truncate text-caption text-muted-foreground tabular-nums"
          >
            {said ?? 'Starts the app over, at one moment'}
          </span>
        </div>
        <Button
          variant="secondary"
          size="sm"
          labels={['Play all', 'Stop']}
          disabled={isBusy && !canStop}
          onClick={canStop ? onStop : onPlayAll}
        >
          {canStop ? 'Stop' : 'Play all'}
        </Button>
      </div>
      <ul className="flex flex-col px-1">
        {rows.map((row) => (
          <One
            key={row.id}
            row={row}
            isBusy={isBusy}
            onGo={onGo}
            onFold={onFold}
          />
        ))}
      </ul>
    </section>
  );
}
