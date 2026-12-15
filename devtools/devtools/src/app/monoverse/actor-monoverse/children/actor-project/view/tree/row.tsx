import { memo, type ReactNode } from 'react';
import { ContextMenu } from '@kestack/web-platform/ui/components/context-menu';
import { MenuTrigger } from '@kestack/web-platform/ui/components/menu';
import { cn } from '@kestack/web-platform/ui/foundations';
import {
  ArrowRightIcon,
  ChevronRightIcon,
  EllipsisIcon,
  FileIcon,
  FolderIcon,
  FolderOpenIcon,
  PackageIcon,
} from 'lucide-react';

import { byTouch } from '../../../../view/shared/index.js';
import type { ChangeStatus, Tie, TreeNode } from '../../logic/shared/index.js';
import { RowMenu, aloneLabel, type RowActions } from './row-menu.js';

export const rowHeight = byTouch ? 44 : 28;
const indent = byTouch ? 14 : 16;
const gutter = byTouch ? 4 : 6;

const statuses: Record<
  ChangeStatus,
  { readonly tone: string; readonly letter: string; readonly word: string }
> = {
  added: { tone: 'text-added', letter: 'A', word: 'added' },
  modified: { tone: 'text-changed', letter: 'M', word: 'changed' },
  deleted: { tone: 'text-removed', letter: 'D', word: 'deleted' },
};

const tint = (colour: string) =>
  `color-mix(in oklch, var(${colour}) 11%, transparent)`;

const ways = {
  uses: { band: tint('--outline-uses'), word: 'The selection uses it' },
  usedBy: { band: tint('--outline-used-by'), word: 'It uses the selection' },
} as const;

const bandOf = ({ towards }: Tie) => {
  const bands = towards.map((way) => ways[way].band);
  return `linear-gradient(90deg, ${bands[0]}, ${bands.at(-1)})`;
};

const icons = {
  file: () => FileIcon,
  package: () => PackageIcon,
  folder: (open: boolean) => (open ? FolderOpenIcon : FolderIcon),
};

export const TreeRow = memo(function TreeRow({
  node,
  depth,
  position,
  of,
  top,
  open,
  appears,
  selected,
  tabbable,
  tie,
  tinted,
  status,
  problem,
  actions,
}: {
  readonly node: TreeNode;
  readonly depth: number;
  readonly position: number;
  readonly of: number;
  readonly top: number;
  readonly open: boolean;
  readonly appears: boolean;
  readonly selected: boolean;
  readonly tabbable: boolean;
  readonly tie: Tie | null;
  readonly tinted: boolean;
  readonly status: ChangeStatus | null;
  readonly problem: boolean;
  readonly actions: RowActions;
}) {
  const { path, name, kind, label } = node;
  const isFolder = kind === 'folder';
  const band = tie === null || selected || !tinted ? null : bandOf(tie);
  const Icon = icons[label === undefined ? kind : 'package'](open);
  const change = status === null ? null : statuses[status];
  return (
    <ContextMenu
      label={name}
      items={<RowMenu node={node} open={open} actions={actions} />}
      className={cn(
        'group/row focus-ring absolute right-1.5 left-0 flex cursor-default items-center gap-1.5 rounded-control text-[13px] leading-none transition-[translate,scale,background-color] motion-reduce:transition-none',
        byTouch && 'text-[15px]',
        appears && 'tree-appears',
        selected
          ? 'bg-(--outline-selected)'
          : band === null && 'hover:bg-foreground/4 active:bg-foreground/6',
      )}
      render={
        <div
          data-path={path}
          role="treeitem"
          aria-selected={selected}
          aria-expanded={isFolder ? open : undefined}
          aria-level={depth + 1}
          aria-posinset={position}
          aria-setsize={of}
          tabIndex={tabbable ? 0 : -1}
          title={byTouch ? undefined : path}
          style={{
            height: rowHeight,
            translate: `0 ${top}px`,
            paddingLeft: gutter + depth * indent,
            ...(band === null ? {} : { background: band }),
          }}
          onClick={() => actions.tap(path)}
        />
      }
    >
      {Array.from({ length: depth }, (_, at) => (
        <span
          key={at}
          aria-hidden
          className="absolute inset-y-0 w-px bg-foreground/8"
          style={{ left: gutter + at * indent + 8 }}
        />
      ))}
      {isFolder ? (
        <button
          type="button"
          tabIndex={-1}
          aria-label={open ? `Fold ${name}` : `Open ${name}`}
          className="relative flex size-4 shrink-0 items-center justify-center text-muted-foreground/70 before:absolute before:-inset-1.5 hover:text-foreground pointer-coarse:before:-inset-x-3 pointer-coarse:before:-inset-y-3.5"
          onClick={(event) => {
            event.stopPropagation();
            actions.toggle(path);
          }}
        >
          <ChevronRightIcon
            className={cn(
              'size-3.5 transition-transform duration-150 ease-out motion-reduce:transition-none',
              open && 'rotate-90',
            )}
          />
        </button>
      ) : (
        <span className="size-4 shrink-0" />
      )}
      <Icon
        aria-hidden
        strokeWidth={1.5}
        className="size-4 shrink-0 text-muted-foreground"
      />
      <span
        className={cn(
          'min-w-0 truncate py-1',
          kind === 'package' && 'font-medium',
          change?.tone,
          status === 'deleted' && 'line-through decoration-current/50',
        )}
      >
        {name}
      </span>
      {label === undefined || label === name ? null : (
        <span className="min-w-0 shrink-2 truncate py-1 text-[0.85em] text-muted-foreground">
          {label}
        </span>
      )}
      <span className="ml-auto flex shrink-0 items-center gap-2 pl-1">
        {tie === null || selected ? null : (
          <span className="sr-only">
            {tie.towards.map((way) => ways[way].word).join('. ')}
          </span>
        )}
        {problem ? (
          <span
            role="img"
            aria-label="Has problems"
            title="Has problems"
            className="size-1.5 rounded-full bg-(--outline-broken)"
          />
        ) : null}
        {change === null ? null : (
          <span
            className={cn(
              'w-3.5 text-center text-[11px] font-semibold',
              change.tone,
            )}
          >
            <span aria-hidden>{kind === 'file' ? change.letter : ''}</span>
            <span className="sr-only">{change.word}</span>
          </span>
        )}
        <span
          className={cn(
            'flex items-center',
            !byTouch &&
              !selected &&
              'opacity-0 group-hover/row:opacity-100 group-focus-visible/row:opacity-100 group-data-open/row:opacity-100',
          )}
        >
          {byTouch ? null : (
            <MenuTrigger
              render={
                <RowButton label={`More for ${name}`}>
                  <EllipsisIcon className="size-3.5" />
                </RowButton>
              }
            />
          )}
          {kind === 'file' ? (
            byTouch ? null : (
              <span className="w-6" />
            )
          ) : (
            <RowButton
              label={`${aloneLabel(node)}: ${name}`}
              onClick={() => actions.showAlone(path)}
            >
              <ArrowRightIcon className="size-3.5 pointer-coarse:size-4" />
            </RowButton>
          )}
        </span>
      </span>
    </ContextMenu>
  );
});

function RowButton({
  label,
  onClick,
  children,
  ...props
}: {
  readonly label: string;
  readonly onClick?: () => void;
  readonly children: ReactNode;
}) {
  return (
    <button
      {...props}
      type="button"
      tabIndex={-1}
      aria-label={label}
      title={byTouch ? undefined : label}
      className="flex h-6 w-6 items-center justify-center rounded-inset text-muted-foreground hover:bg-foreground/8 hover:text-foreground pointer-coarse:h-11 pointer-coarse:w-11"
      onClick={(event) => {
        event.stopPropagation();
        onClick?.();
      }}
    >
      {children}
    </button>
  );
}
