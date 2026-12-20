import { ChevronRightIcon, FolderIcon } from 'lucide-react';
import { memo } from 'react';
import { SwipeRow } from '@kestack/web-platform/ui/blocks/swipe-row';
import { Checkbox } from '@kestack/web-platform/ui/components/checkbox';
import { cn } from '@kestack/web-platform/ui/foundations';
import type { FileReview } from '../../../../../../../../../server/rpc/contract/index.js';
import type { Colour } from '../../../shared/index.js';
import { COLOUR, Since } from '../../../view/shared/index.js';
import { checkOf } from '../shared/index.js';

type Send = (
  message:
    | {
        readonly _tag: 'FolderToggled';
        readonly path: string;
        readonly open: boolean;
      }
    | { readonly _tag: 'FileChosen'; readonly path: string }
    | { readonly _tag: 'ReviewChosen'; readonly path: string }
    | {
        readonly _tag: 'Marked';
        readonly path: string;
        readonly reviewed: boolean;
      },
) => void;

export interface RowProps {
  readonly kind: 'folder' | 'file';
  readonly path: string;
  readonly name: string;
  readonly depth: number;
  readonly colour: Colour;
  readonly open: boolean;
  readonly done: number;
  readonly total: number;
  readonly state: FileReview | null;
  readonly opened: boolean;
  readonly selected: boolean;
  readonly swipe: boolean;
  readonly send: Send;
}

const GUIDE = 12;

const CHECK = 'relative after:absolute after:-inset-2';

export const Row = memo(function Row(row: RowProps) {
  const { kind, path, depth, colour, total, state, send } = row;
  const changed = kind === 'folder' ? total > 0 : state !== null;
  const reviewed = kind === 'folder' ? checkOf(row) : state === 'reviewed';
  const body = (
    <div
      role="treeitem"
      aria-level={depth + 1}
      aria-expanded={kind === 'folder' ? row.open : undefined}
      aria-selected={row.opened}
      className={cn(
        'group/row flex h-6 items-center gap-1.5 bg-background pr-2 pl-1 pointer-coarse:h-9',
        row.opened
          ? 'bg-foreground/10'
          : row.selected
            ? 'bg-foreground/5'
            : 'pointer-fine:hover:bg-foreground/5',
        kind === 'file' && state === 'reviewed' && 'opacity-55',
        !changed && 'opacity-55',
      )}
    >
      <button
        type="button"
        onClick={() =>
          kind === 'folder'
            ? send({ _tag: 'FolderToggled', path, open: !row.open })
            : send({ _tag: 'FileChosen', path })
        }
        className="flex h-full min-w-0 flex-1 items-center gap-1 text-left outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
      >
        <span
          aria-hidden
          style={{
            width: depth * GUIDE,
            backgroundImage: `repeating-linear-gradient(to right, transparent 0 ${GUIDE / 2 - 1}px, var(--border) ${GUIDE / 2 - 1}px ${GUIDE / 2}px, transparent ${GUIDE / 2}px ${GUIDE}px)`,
          }}
          className="h-full shrink-0"
        />
        <span className="flex w-4 shrink-0 justify-center text-muted-foreground">
          {kind === 'folder' && (
            <ChevronRightIcon
              aria-hidden
              className={cn(
                'size-3.5 transition-transform duration-150 ease-out motion-reduce:transition-none',
                row.open && 'rotate-90',
              )}
            />
          )}
        </span>
        {kind === 'folder' && (
          <FolderIcon
            aria-hidden
            className="size-3.5 shrink-0 text-muted-foreground"
          />
        )}
        <span
          className={cn(
            'min-w-0 truncate font-mono text-label',
            COLOUR[colour],
          )}
        >
          {row.name}
        </span>
        <Since state={state} />
      </button>
      {kind === 'folder' && changed && (
        <>
          <span className="w-[7ch] shrink-0 text-right font-mono text-caption text-muted-foreground tabular-nums">
            {row.done}/{total}
          </span>
          <button
            type="button"
            aria-label={`Review ${path}`}
            onClick={() => send({ _tag: 'ReviewChosen', path })}
            className={cn(
              'h-5 w-14 shrink-0 rounded-sm text-caption text-foreground outline-none hover:bg-foreground/10 focus-visible:visible focus-visible:outline-2 focus-visible:outline-ring pointer-coarse:visible pointer-coarse:h-7',
              row.selected ? 'visible' : 'invisible group-hover/row:visible',
            )}
          >
            Review
          </button>
        </>
      )}
      <span className="flex w-6 shrink-0 justify-center pointer-coarse:w-9">
        {changed && (
          <Checkbox
            className={CHECK}
            aria-label={
              kind === 'folder'
                ? `Reviewed every file in ${path}`
                : `Reviewed ${path}`
            }
            checked={reviewed}
            onCheckedChange={() =>
              send({ _tag: 'Marked', path, reviewed: reviewed !== true })
            }
          />
        )}
      </span>
    </div>
  );
  if (!row.swipe || !changed) return body;
  return (
    <SwipeRow
      returns
      tone="quiet"
      direction="left"
      label={
        kind === 'folder'
          ? 'Review'
          : reviewed === true
            ? 'Not viewed'
            : 'Viewed'
      }
      onSwipe={() =>
        kind === 'folder'
          ? send({ _tag: 'ReviewChosen', path })
          : send({ _tag: 'Marked', path, reviewed: reviewed !== true })
      }
    >
      {body}
    </SwipeRow>
  );
});
