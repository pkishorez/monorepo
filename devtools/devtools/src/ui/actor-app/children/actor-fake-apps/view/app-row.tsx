import { CopyIcon, EllipsisIcon, PlayIcon, XIcon } from 'lucide-react';
import { Router } from '@kestack/kabuki/react/routing';
import {
  ListCaption,
  ListItem,
  ListText,
  ListTitle,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { Button } from '@kestack/web-platform/ui/components/button';
import { ContextMenu } from '@kestack/web-platform/ui/components/context-menu';
import {
  MenuItem,
  MenuSeparator,
  MenuTrigger,
} from '@kestack/web-platform/ui/components/menu';
import { routes } from '../../../../routes.js';
import {
  AppMenuItems,
  copyFolder,
  shortFolder,
} from '../../../view/shared/index.js';
import type { recentOf, runningOf } from '../shared/index.js';

export function RunningCard({
  app,
  glyph,
  tabs,
  stopping,
  onStop,
}: {
  readonly app: ReturnType<typeof runningOf>[number];
  readonly glyph: string;
  readonly tabs: string | null;
  readonly stopping: boolean;
  readonly onStop: () => void;
}) {
  return (
    <li>
      <ContextMenu
        label={app.name}
        disabled={stopping}
        items={<AppMenuItems app={app} onStop={onStop} />}
      >
        <div className="flex items-center gap-3 rounded-card py-3 pr-2 pl-3 ring-1 ring-border">
          <span
            aria-hidden
            className="grid size-10 shrink-0 place-items-center rounded-control bg-muted text-control font-semibold"
          >
            {glyph}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-control">{app.name}</p>
            <p className="truncate text-label font-normal text-muted-foreground">
              {stopping ? 'Stopping…' : shortFolder(app.folder)}
              {tabs !== null && !stopping && (
                <span className="text-foreground"> · {tabs}</span>
              )}
            </p>
          </div>
          {!stopping && (
            <>
              <Button
                size="sm"
                render={<Router.Link to={routes.FakeApp({ id: app.id })} />}
              >
                Open
              </Button>
              <MenuTrigger
                aria-label={`More for ${app.name}`}
                render={<Button size="icon-sm" variant="ghost" />}
              >
                <EllipsisIcon aria-hidden />
              </MenuTrigger>
            </>
          )}
        </div>
      </ContextMenu>
    </li>
  );
}

export function RecentRow({
  app: { name, folder },
  disabled,
  onStart,
  onForget,
}: {
  readonly app: ReturnType<typeof recentOf>[number];
  readonly disabled: boolean;
  readonly onStart: () => void;
  readonly onForget: () => void;
}) {
  return (
    <ListItem>
      <ContextMenu
        label={name}
        items={
          <>
            <MenuItem disabled={disabled} onClick={onStart}>
              <PlayIcon aria-hidden /> Start
            </MenuItem>
            <MenuItem onClick={() => copyFolder(folder)}>
              <CopyIcon aria-hidden /> Copy folder
            </MenuItem>
            <MenuSeparator />
            <MenuItem onClick={onForget}>
              <XIcon aria-hidden /> Remove from Recent
            </MenuItem>
          </>
        }
      >
        <div className={rowClass({ lines: 2 })}>
          <ListText>
            <button
              type="button"
              aria-label={`Start ${name}`}
              disabled={disabled}
              onClick={onStart}
              className="text-left outline-none after:absolute after:inset-0 after:rounded-control focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-ring"
            >
              <ListTitle>{name}</ListTitle>
            </button>
            <ListCaption>{shortFolder(folder)}</ListCaption>
          </ListText>
          <MenuTrigger
            aria-label={`More for ${name}`}
            render={
              <Button
                size="icon-sm"
                variant="ghost"
                className="relative z-1 -mr-2"
              />
            }
          >
            <EllipsisIcon aria-hidden />
          </MenuTrigger>
        </div>
      </ContextMenu>
    </ListItem>
  );
}
