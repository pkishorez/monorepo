import { AppWindowIcon, ChevronRightIcon } from 'lucide-react';
import type { KeyboardEvent } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Router } from '@kestack/kabuki/react/routing';
import {
  Collapsible,
  CollapsiblePanel,
  CollapsibleTrigger,
} from '@kestack/web-platform/ui/components/collapsible';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import { cn } from '@kestack/web-platform/ui/foundations';
import { StatusDot } from '../../../actor-app/view/shared/index.js';
import { routes } from '../../../routes.js';
import { isListing, sidebarTree } from '../shared/index.js';
import type { SessionStatus, TreeApp } from '../shared/index.js';
import type { KabukiAppsShape } from '../shape.js';

const SAID: Record<SessionStatus, string> = {
  Connected: 'connected',
  Reconnecting: 'reconnecting',
};

const LEVEL = ['ps-2', 'ps-7', 'ps-12'] as const;

const GUIDE =
  'relative before:pointer-events-none before:absolute before:inset-y-0 before:border-s-(length:--hairline) before:border-border';

const ROW =
  'group/row flex min-h-item w-full items-center gap-1 rounded-control pe-2 text-left text-control text-muted-foreground touch-manipulation outline-offset-[-2px] transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:outline-ring active:bg-foreground/5 pointer-fine:hover:bg-foreground/5 pointer-fine:hover:text-foreground';

const TWISTIE =
  'size-4 shrink-0 text-muted-foreground transition-transform duration-150 ease-out motion-reduce:transition-none';

const isApp = (row: HTMLElement) => row.dataset['app'] !== undefined;

const moveInTree = (
  event: KeyboardEvent<HTMLElement>,
  onFold: (app: string) => void,
) => {
  const rows = [
    ...event.currentTarget.querySelectorAll<HTMLElement>('[data-tree-row]'),
  ];
  const at = rows.findIndex((row) => row === document.activeElement);
  const row = rows[at];
  if (row === undefined) return;
  const open = row.getAttribute('aria-expanded') === 'true';
  const next = rows[at + 1];
  switch (event.key) {
    case 'ArrowDown':
      next?.focus();
      break;
    case 'ArrowUp':
      rows[at - 1]?.focus();
      break;
    case 'Home':
      rows[0]?.focus();
      break;
    case 'End':
      rows.at(-1)?.focus();
      break;
    case 'ArrowRight':
      if (isApp(row) && !open) onFold(row.dataset['app']!);
      else if (isApp(row) && next !== undefined && !isApp(next)) next.focus();
      break;
    case 'ArrowLeft':
      if (isApp(row) && open) onFold(row.dataset['app']!);
      else if (!isApp(row)) rows.slice(0, at).findLast(isApp)?.focus();
      break;
    default:
      return;
  }
  event.preventDefault();
};

function Folder({
  app,
  onFold,
}: {
  readonly app: TreeApp;
  readonly onFold: () => void;
}) {
  return (
    <button
      type="button"
      data-tree-row
      data-app={app.app}
      aria-expanded={app.open}
      aria-label={app.label}
      onClick={onFold}
      className={cn(
        ROW,
        LEVEL[1],
        'text-foreground',
        !app.open && app.holdsCurrent && 'bg-foreground/8',
      )}
    >
      <ChevronRightIcon
        aria-hidden
        className={cn(TWISTIE, app.open && 'rotate-90')}
      />
      <AppWindowIcon
        aria-hidden
        className="size-4 shrink-0 text-muted-foreground"
      />
      <span className="ms-1 min-w-0 flex-1 truncate">{app.app}</span>
      <span className="shrink-0 text-label font-normal text-muted-foreground tabular-nums">
        {app.sessions.length}
      </span>
    </button>
  );
}

function Sessions({ app }: { readonly app: TreeApp }) {
  return (
    <ul className={cn(GUIDE, 'before:start-9')}>
      {app.sessions.map(({ name, status, path, current }) => (
        <li key={name}>
          <Router.Link
            to={routes.KabukiApp({ name })}
            data-tree-row
            aria-current={current ? 'page' : undefined}
            className={cn(
              ROW,
              LEVEL[2],
              current &&
                'bg-foreground/8 text-foreground pointer-fine:hover:bg-foreground/8',
            )}
          >
            <span aria-hidden className="size-4 shrink-0" />
            <span
              aria-hidden
              className="grid size-4 shrink-0 place-items-center"
            >
              <StatusDot status={status} className="size-2" />
            </span>
            <span className="ms-1 shrink-0 font-mono text-label font-normal">
              {name}
            </span>
            <span
              aria-hidden
              data-path={path}
              className={cn(
                'ms-1 min-w-0 flex-1 truncate text-caption text-muted-foreground opacity-0 transition-opacity duration-150 ease-out after:content-[attr(data-path)] group-focus-visible/row:opacity-100 pointer-fine:group-hover/row:opacity-100',
                current && 'opacity-100',
              )}
            />
            <span className="sr-only">, {SAID[status]}</span>
          </Router.Link>
        </li>
      ))}
    </ul>
  );
}

function Loading() {
  return (
    <div aria-hidden className="flex flex-col">
      {[1, 2, 2].map((level, at) => (
        <div
          key={at}
          className={cn('flex min-h-item items-center gap-1', LEVEL[level])}
        >
          <span className="size-4 shrink-0" />
          <Skeleton className="size-4 rounded-inset" />
          <Skeleton className="ms-1 h-3 w-28" />
        </div>
      ))}
    </div>
  );
}

export function Body(self: ViewPropsOf<typeof KabukiAppsShape>) {
  const { route } = Router.useRouter<typeof routes>();
  const shown = route?._tag === 'KabukiApp' ? route.params.name : null;
  const tree = sidebarTree(self, shown);
  const listing = isListing(self);
  const onFold = (app: string) => self.send({ _tag: 'AppFolded', app });
  return (
    <Collapsible defaultOpen className="flex flex-col">
      <CollapsibleTrigger
        chevron={false}
        className={cn(
          'flex min-h-item w-full gap-1 rounded-control pe-2 text-caption font-semibold data-open:text-muted-foreground not-data-disabled:hover:text-foreground',
          LEVEL[0],
        )}
      >
        <ChevronRightIcon
          aria-hidden
          className={cn(TWISTIE, 'group-data-open/collapsible:rotate-90')}
        />
        <span className="min-w-0 flex-1 truncate">Kabuki apps</span>
        {listing && (
          <span className="font-normal tabular-nums">{tree.length}</span>
        )}
      </CollapsibleTrigger>
      <CollapsiblePanel>
        <div className={cn(GUIDE, 'before:start-4')}>
          {!listing && <Loading />}
          {listing && tree.length === 0 && (
            <p
              className={cn(
                'flex min-h-item items-center pe-2 text-caption text-muted-foreground',
                LEVEL[1],
              )}
            >
              None open. Open a Kabuki app to see it here.
            </p>
          )}
          <ul
            aria-label="Kabuki apps"
            onKeyDown={(event) => moveInTree(event, onFold)}
          >
            {tree.map((app) => (
              <li key={app.app}>
                <Folder app={app} onFold={() => onFold(app.app)} />
                {app.open && <Sessions app={app} />}
              </li>
            ))}
          </ul>
        </div>
      </CollapsiblePanel>
    </Collapsible>
  );
}
