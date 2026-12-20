import {
  CopyIcon,
  EllipsisIcon,
  TrashIcon,
  TriangleAlertIcon,
} from 'lucide-react';
import {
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
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@kestack/web-platform/ui/components/tooltip';
import { cn } from '@kestack/web-platform/ui/foundations';
import { Router } from '@kestack/kabuki/react/routing';
import { routes } from '../../../../routes.js';
import { copyFolder } from '../../../view/shared/index.js';

export function ProjectRow({
  id,
  project,
  glyph,
  caption,
  highlighted,
  onRemove,
}: {
  readonly id: string;
  readonly project: {
    readonly name: string;
    readonly folder: string;
    readonly path: string;
    readonly found: boolean;
  };
  readonly glyph: string;
  readonly caption: string;
  readonly highlighted: boolean;
  readonly onRemove: () => void;
}) {
  const { name, folder, found } = project;
  return (
    <ListItem divider="glyph">
      <ContextMenu
        label={name}
        align="end"
        items={
          <>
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
        <div
          aria-current={highlighted || undefined}
          className={cn(
            rowClass({ lines: 2, press: found }),
            'relative rounded-control transition-colors duration-300',
            highlighted && 'bg-muted',
          )}
        >
          <span
            aria-hidden
            className={cn(
              'grid size-9 shrink-0 place-items-center rounded-control text-label font-semibold',
              found ? 'bg-muted' : 'bg-destructive/10 text-destructive',
              highlighted && found && 'bg-background',
            )}
          >
            {found ? glyph : <TriangleAlertIcon className="size-4" />}
          </span>
          <ListText>
            <ListTitle>
              {found ? (
                <Tooltip>
                  <TooltipTrigger
                    render={
                      <Router.Link
                        to={routes.Project({ id })}
                        className="outline-none after:absolute after:inset-0 after:rounded-control focus-visible:after:ring-2 focus-visible:after:ring-ring"
                      />
                    }
                  >
                    {name}
                  </TooltipTrigger>
                  <TooltipContent>{project.path}</TooltipContent>
                </Tooltip>
              ) : (
                name
              )}
            </ListTitle>
            <span className="flex min-w-0 text-caption text-muted-foreground">
              {found ? (
                <span className="truncate">{caption}</span>
              ) : (
                <span className="truncate text-destructive">{caption}</span>
              )}
            </span>
          </ListText>
          {found ? (
            <MenuTrigger
              aria-label={`More for ${name}`}
              render={
                <Button
                  size="icon-sm"
                  variant="ghost"
                  className="relative -mr-2"
                />
              }
            >
              <EllipsisIcon aria-hidden />
            </MenuTrigger>
          ) : (
            <Button
              size="sm"
              variant="secondary"
              className="relative"
              onClick={onRemove}
            >
              Remove
            </Button>
          )}
        </div>
      </ContextMenu>
    </ListItem>
  );
}
