import {
  ArrowUpRightIcon,
  CopyIcon,
  EllipsisIcon,
  RefreshCwIcon,
  TrashIcon,
  TriangleAlertIcon,
} from 'lucide-react';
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
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import { cn } from '@kestack/web-platform/ui/foundations';
import { routes } from '../../../../routes.js';
import { copyFolder } from '../../../view/shared/index.js';
import type { keptOf } from '../shared/index.js';

const STRETCHED =
  'min-w-0 outline-none after:absolute after:inset-0 after:rounded-control focus-visible:after:outline-2 focus-visible:after:-outline-offset-2 focus-visible:after:outline-ring';

export function AppRow({
  app,
  glyph,
  caption,
  url,
  tabs,
  rebuilding,
  onRebuild,
  onRemove,
}: {
  readonly app: ReturnType<typeof keptOf>[number];
  readonly glyph: string;
  readonly caption: string;
  readonly url: string | null;
  readonly tabs: string | null;
  readonly rebuilding: boolean;
  readonly onRebuild: () => void;
  readonly onRemove: () => void;
}) {
  const { id, name, folder, where } = app;
  const lost = !where.found;
  return (
    <ListItem divider="glyph">
      <ContextMenu
        label={name}
        align="end"
        items={
          <>
            {!lost && (
              <MenuItem disabled={rebuilding} onClick={onRebuild}>
                <RefreshCwIcon aria-hidden /> Rebuild
              </MenuItem>
            )}
            {url !== null && (
              <MenuItem
                render={<a href={url} target="_blank" rel="noreferrer" />}
              >
                <ArrowUpRightIcon aria-hidden /> Open in a tab
              </MenuItem>
            )}
            <MenuItem onClick={() => copyFolder(folder)}>
              <CopyIcon aria-hidden /> Copy folder
            </MenuItem>
            <MenuSeparator />
            <MenuItem destructive onClick={onRemove}>
              <TrashIcon aria-hidden /> Remove
            </MenuItem>
          </>
        }
      >
        <div className={rowClass({ lines: 2, press: !lost })}>
          <span
            aria-hidden
            className={cn(
              'grid size-9 shrink-0 place-items-center rounded-control text-label font-semibold',
              lost ? 'bg-destructive/10 text-destructive' : 'bg-muted',
            )}
          >
            {lost ? <TriangleAlertIcon className="size-4" /> : glyph}
          </span>
          <ListText>
            <span className="flex min-w-0 items-center gap-1.5">
              {lost ? (
                <ListTitle>{name}</ListTitle>
              ) : (
                <Router.Link to={routes.FakeApp({ id })} className={STRETCHED}>
                  <ListTitle>{name}</ListTitle>
                </Router.Link>
              )}
              <Spinner
                label={`Rebuilding ${name}`}
                aria-hidden={!rebuilding}
                className={cn('size-3.5 shrink-0', !rebuilding && 'invisible')}
              />
            </span>
            <ListCaption>
              <span className={cn(lost && 'text-destructive')}>{caption}</span>
              {tabs !== null && (
                <span className="text-foreground"> · {tabs}</span>
              )}
            </ListCaption>
          </ListText>
          {lost ? (
            <Button
              size="sm"
              variant="secondary"
              className="relative z-1"
              onClick={onRemove}
            >
              Remove
            </Button>
          ) : (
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
          )}
        </div>
      </ContextMenu>
    </ListItem>
  );
}
