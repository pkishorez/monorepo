import { useState } from 'react';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@kestack/web-platform/ui/components/popover';
import { cn } from '@kestack/web-platform/ui/foundations';
import {
  DoorOpenIcon,
  FileIcon,
  FocusIcon,
  FolderGit2Icon,
  FolderIcon,
  PackageIcon,
  TriangleAlertIcon,
  XIcon,
} from 'lucide-react';

import type { TreeNode } from '../../logic/shared/index.js';
import type { NamedEdge, NamedEdges } from '../lenses/connections.js';
import type {
  Connection,
  Finding,
  SelectionFindings,
} from '../../logic/shared/index.js';

export interface SelectionColours {
  readonly uses: string;
  readonly usedBy: string;
  readonly broken: string;
  readonly warned: string;
  readonly excepted: string;
}

const focusLabel = 'Show this folder alone';

const iconOf = { folder: FolderIcon, file: FileIcon, package: PackageIcon };

export function selectionAction(
  node: Pick<TreeNode, 'kind'>,
  changesOn: boolean,
): string {
  if (node.kind === 'package') return 'Open package';
  if (node.kind === 'file') return 'Open file';
  return changesOn ? 'View changes' : 'Browse files';
}

export function SelectionBar({
  scope,
  node,
  root,
  changesOn,
  connections,
  edges = null,
  onPick,
  findings,
  colours,
  onActivate,
  onChanges,
  onFocus,
  onClear,
  panel = false,
}: {
  scope: 'repo' | 'package';
  node: TreeNode;
  root: boolean;
  changesOn: boolean;
  connections: ReadonlyMap<string, Connection>;
  edges?: NamedEdges | null;
  onPick?: ((path: string) => void) | undefined;
  findings: SelectionFindings;
  colours: SelectionColours;
  onActivate: () => void;
  onChanges?: (() => void) | undefined;
  onFocus?: (() => void) | undefined;
  onClear: () => void;
  panel?: boolean;
}) {
  let uses = 0;
  let usedBy = 0;
  for (const connection of connections.values()) {
    uses += connection.uses;
    usedBy += connection.usedBy;
  }
  const words =
    scope === 'repo'
      ? { uses: 'Depends on', usedBy: 'Used by' }
      : { uses: 'Uses', usedBy: 'Used by' };
  const action = selectionAction(node, changesOn);
  const Icon = root
    ? scope === 'repo'
      ? FolderGit2Icon
      : PackageIcon
    : iconOf[node.kind];
  const label = node.label ?? node.name;
  const compact = onChanges !== undefined && !panel;
  const counts = (
    <>
      {edges === null || onPick === undefined ? (
        <>
          <Count
            colour={colours.uses}
            label={words.uses}
            value={uses}
            compact={compact}
          />
          <Count
            colour={colours.usedBy}
            label={words.usedBy}
            value={usedBy}
            compact={compact}
          />
        </>
      ) : (
        <>
          <EdgeList
            colour={colours.uses}
            label={words.uses}
            edges={edges.uses}
            compact={compact}
            onPick={onPick}
          />
          <EdgeList
            colour={colours.usedBy}
            label={words.usedBy}
            edges={edges.usedBy}
            compact={compact}
            onPick={onPick}
          />
        </>
      )}
      {findings.violations.length > 0 ? (
        <FindingList
          findings={findings.violations}
          word={
            scope === 'package'
              ? findings.violations.length === 1
                ? 'violation'
                : 'violations'
              : 'broken'
          }
          what="show what is wrong"
          icon={TriangleAlertIcon}
          colour={colours.broken}
        />
      ) : null}
      {findings.warnings.length > 0 ? (
        <FindingList
          findings={findings.warnings}
          word={findings.warnings.length === 1 ? 'warning' : 'warnings'}
          what="show what it warns of"
          icon={TriangleAlertIcon}
          colour={colours.warned}
        />
      ) : null}
      {findings.excepted.length > 0 ? (
        <FindingList
          findings={findings.excepted}
          word={findings.excepted.length === 1 ? 'exception' : 'exceptions'}
          what="show which door or exception lets each import through"
          icon={DoorOpenIcon}
          short
          colour={colours.excepted}
        />
      ) : null}
    </>
  );

  if (panel)
    return (
      <div
        role="region"
        aria-label="Selection"
        className="flex h-24 flex-col gap-2 px-1"
      >
        <div className="flex h-8 min-w-0 items-center gap-2 pl-1">
          {root ? (
            <span className="min-w-0 flex-1 truncate text-[13px] text-muted-foreground">
              Nothing selected
            </span>
          ) : (
            <>
              <Icon
                aria-hidden
                className="size-4 shrink-0 text-muted-foreground"
                strokeWidth={1.75}
              />
              <span
                className="min-w-0 flex-1 truncate text-sm font-medium"
                title={node.path}
              >
                {label}
              </span>
              {onFocus === undefined ? null : (
                <Button
                  size="icon-sm"
                  variant="quiet"
                  aria-label={focusLabel}
                  title={focusLabel}
                  className="shrink-0"
                  onClick={onFocus}
                >
                  <FocusIcon aria-hidden className="size-3.5" />
                </Button>
              )}
              <Button
                size="icon-sm"
                variant="quiet"
                aria-label="Clear selection"
                title="Clear selection"
                className="shrink-0"
                onClick={onClear}
              >
                <XIcon aria-hidden className="size-3.5" />
              </Button>
            </>
          )}
        </div>
        <div className="flex h-4 min-w-0 items-center gap-x-3 overflow-hidden pl-1 text-xs whitespace-nowrap text-muted-foreground tabular-nums">
          {root ? 'Click a row to see what it connects to.' : counts}
        </div>
        <div
          className={cn(
            'mt-auto grid gap-1.5',
            onChanges === undefined ? 'grid-cols-1' : 'grid-cols-2',
          )}
        >
          <Button
            size="sm"
            variant={root ? 'secondary' : 'primary'}
            onClick={onActivate}
          >
            {root
              ? changesOn
                ? 'View all changes'
                : 'Browse all files'
              : onChanges === undefined
                ? action
                : 'Open'}
          </Button>
          {onChanges === undefined ? null : (
            <Button size="sm" variant="secondary" onClick={onChanges}>
              View changes
            </Button>
          )}
        </div>
      </div>
    );

  return (
    <div
      data-space-ignore
      role="region"
      aria-label="Selection"
      className={cn(
        'absolute inset-x-0 bottom-0 z-10 flex items-center gap-3 border-t border-border/70 bg-background/95 py-2 pr-2 pl-4 backdrop-blur-md',
        'pb-[max(0.5rem,env(safe-area-inset-bottom))]',
        'sm:right-auto sm:bottom-4 sm:left-1/2 sm:w-max sm:max-w-[min(48rem,calc(100%-2rem))] sm:-translate-x-1/2 sm:gap-4 sm:rounded-xl sm:border-t-0 sm:py-1.5 sm:pr-1.5 sm:pl-4',
        'sm:shadow-[0_0_0_1px_var(--color-border),0_8px_24px_-8px_rgb(0_0_0/0.3),0_2px_6px_-2px_rgb(0_0_0/0.15)]',
      )}
    >
      <Icon
        aria-hidden
        className="size-4 shrink-0 text-muted-foreground"
        strokeWidth={1.75}
      />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5 sm:flex-row sm:items-center sm:gap-4">
        <span
          className="min-w-0 truncate text-sm font-medium sm:max-w-80"
          title={node.path}
        >
          {label}
        </span>
        {root ? null : (
          <span className="flex min-w-0 items-center gap-3 text-xs whitespace-nowrap text-muted-foreground tabular-nums">
            {counts}
          </span>
        )}
      </div>
      {onChanges === undefined ? null : (
        <Button variant="secondary" className="shrink-0" onClick={onChanges}>
          <Short wide="View changes" narrow="Changes" />
        </Button>
      )}
      <Button className="shrink-0" onClick={onActivate}>
        {onChanges === undefined ? (
          action
        ) : (
          <Short wide={action} narrow="Open" />
        )}
      </Button>
      {onFocus === undefined ? null : (
        <Button
          size="icon"
          variant="quiet"
          aria-label={focusLabel}
          title={focusLabel}
          className="shrink-0"
          onClick={onFocus}
        >
          <FocusIcon aria-hidden className="size-4" />
        </Button>
      )}
      {root ? null : (
        <Button
          size="icon"
          variant="quiet"
          aria-label="Clear selection"
          className="shrink-0"
          onClick={onClear}
        >
          <XIcon aria-hidden className="size-4" />
        </Button>
      )}
    </div>
  );
}

function FindingList({
  findings,
  word,
  what,
  icon: Icon,
  colour,
  short = false,
}: {
  findings: ReadonlyArray<Finding>;
  word: string;
  what: string;
  icon: typeof TriangleAlertIcon;
  colour: string;
  short?: boolean;
}) {
  const count = findings.length;
  return (
    <Popover>
      <PopoverTrigger
        className="-mx-1 flex h-5 items-center gap-1 rounded-md px-1 transition-colors duration-150 outline-none hover:bg-foreground/[0.06] focus-visible:ring-2 focus-visible:ring-ring/50"
        style={{ color: colour }}
        aria-label={`${count} ${word}: ${what}`}
        title={`${count} ${word}`}
      >
        <Icon aria-hidden className="size-3.5" />
        {short ? count : `${count} ${word}`}
      </PopoverTrigger>
      <PopoverContent
        side="top"
        align="start"
        className="max-h-80 w-[min(28rem,calc(100vw-2rem))]"
      >
        <ul className="flex flex-col gap-3">
          {findings.map(({ message, where }, index) => (
            <li
              key={`${index}\0${where}`}
              className="flex flex-col gap-1 text-xs"
            >
              <span className="leading-snug text-foreground">{message}</span>
              <span className="font-mono text-[11px] [overflow-wrap:anywhere] text-muted-foreground">
                {where}
              </span>
            </li>
          ))}
        </ul>
      </PopoverContent>
    </Popover>
  );
}

function Short({ wide, narrow }: { wide: string; narrow: string }) {
  return (
    <>
      <span className="sm:hidden">{narrow}</span>
      <span className="max-sm:hidden">{wide}</span>
    </>
  );
}

function Count({
  colour,
  label,
  value,
  compact,
}: {
  colour: string;
  label: string;
  value: number;
  compact: boolean;
}) {
  return (
    <span className="flex items-center gap-1.5">
      <i
        aria-hidden
        className="block h-0.5 w-3 rounded-full"
        style={{ background: colour }}
      />
      <span className={compact ? 'max-sm:sr-only' : undefined}>{label}</span>{' '}
      <span className="text-foreground">{value}</span>
    </span>
  );
}

function EdgeList({
  colour,
  label,
  edges,
  compact,
  onPick,
}: {
  colour: string;
  label: string;
  edges: ReadonlyArray<NamedEdge>;
  compact: boolean;
  onPick: (path: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const dev = edges.filter((edge) => edge.dev).length;
  const count = (
    <Count
      colour={colour}
      label={label}
      value={edges.length}
      compact={compact}
    />
  );
  if (edges.length === 0) return count;
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger
        className="-mx-1 flex h-5 items-center rounded-md px-1 transition-colors duration-150 outline-none hover:bg-foreground/[0.06] focus-visible:ring-2 focus-visible:ring-ring/50"
        aria-label={`${label} ${edges.length}: list them`}
        title={
          dev === 0
            ? `${label} ${edges.length}`
            : `${label} ${edges.length}, ${dev} only as a dev dependency`
        }
      >
        {count}
      </PopoverTrigger>
      <PopoverContent
        side="top"
        align="start"
        className="max-h-80 w-[min(22rem,calc(100vw-2rem))]"
      >
        <div className="flex flex-col gap-1">
          <span className="px-2 pt-0.5 pb-1 text-[11px] font-medium text-muted-foreground">
            {label} · {edges.length}
          </span>
          <ul className="-mx-1 flex flex-col">
            {edges.map((edge) => (
              <li key={edge.path}>
                <button
                  type="button"
                  title={edge.path}
                  onClick={() => {
                    setOpen(false);
                    onPick(edge.path);
                  }}
                  className="flex min-h-8 w-full items-center gap-2 rounded-md px-2 py-1 text-left transition-colors duration-150 outline-none hover:bg-muted/70 focus-visible:ring-2 focus-visible:ring-ring/50 max-sm:min-h-11"
                >
                  <PackageIcon
                    aria-hidden
                    className="size-3.5 shrink-0"
                    style={{ color: colour }}
                    strokeWidth={1.75}
                  />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-[13px]">{edge.name}</span>
                    <span className="truncate font-mono text-[11px] text-muted-foreground">
                      {edge.path}
                    </span>
                  </span>
                  {edge.dev ? (
                    <span className="shrink-0 rounded-sm bg-muted px-1 text-[11px] text-muted-foreground">
                      dev
                    </span>
                  ) : null}
                </button>
              </li>
            ))}
          </ul>
        </div>
      </PopoverContent>
    </Popover>
  );
}
