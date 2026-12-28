import type { ReactNode } from 'react';
import {
  LibraryIcon,
  MonitorIcon,
  MonitorOffIcon,
  RotateCwIcon,
  Trash2Icon,
} from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import {
  awayLine,
  hasManyComputers,
  reachableComputers,
} from '@kestack/connect-sdk/ui';
import {
  List,
  ListCaption,
  ListItem,
  ListText,
  ROW_DATA,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { Button } from '@kestack/web-platform/ui/components/button';
import { ContextMenu } from '@kestack/web-platform/ui/components/context-menu';
import {
  Empty,
  EmptyActions,
  EmptyDescription,
  EmptyIcon,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import { MenuItem } from '@kestack/web-platform/ui/components/menu';
import { Progress } from '@kestack/web-platform/ui/components/progress';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import { cn } from '@kestack/web-platform/ui/foundations';
import {
  hasNoComputer,
  videoLine,
  playsOffline,
  shownProgress,
  videoTitle,
  toolMissing,
  toolsOn,
  videoKey,
  videoRows,
} from '../shared/index.ts';
import type { LibraryShape } from '../shape.ts';

export function Videos({
  pictures,
  ...self
}: ViewPropsOf<typeof LibraryShape> & {
  readonly pictures: ReadonlyMap<string, ReactNode>;
}) {
  const { model, send } = self;
  const computers = self.data.computers.value;
  const { rows, status } = videoRows(self);
  if (hasNoComputer(self))
    return (
      <Empty>
        <EmptyIcon>
          <MonitorIcon />
        </EmptyIcon>
        <EmptyTitle>No Computer runs Library</EmptyTitle>
        <EmptyDescription>
          In the Computers tab, add Library to a Computer. Your videos are kept
          there.
        </EmptyDescription>
      </Empty>
    );
  if (status === 'loading')
    return (
      <div className="flex flex-col gap-4 pt-1" aria-label="Loading">
        {['w-4/5', 'w-3/5', 'w-2/3'].map((width) => (
          <div key={width} className="flex items-start gap-3">
            <Skeleton className="aspect-video w-24 shrink-0 rounded-inset" />
            <div className="flex flex-1 flex-col gap-2 pt-1">
              <Skeleton className={cn('h-4', width)} />
              <Skeleton className="h-3 w-2/5" />
            </div>
          </div>
        ))}
      </div>
    );
  if (status === 'away')
    return (
      <Empty>
        <EmptyIcon>
          <MonitorOffIcon />
        </EmptyIcon>
        <EmptyTitle>{awayLine(computers)}</EmptyTitle>
        <EmptyDescription>
          Your videos show here once it is back.
        </EmptyDescription>
      </Empty>
    );
  if (rows.length === 0)
    return (
      <Empty>
        <EmptyIcon>
          <LibraryIcon />
        </EmptyIcon>
        <EmptyTitle>No videos yet</EmptyTitle>
        <EmptyDescription>
          Add a YouTube link. Your Computer downloads it, cuts what isn’t worth
          your time and sums it up.
        </EmptyDescription>
        {reachableComputers(computers).length > 0 && (
          <EmptyActions>
            <Button
              variant="secondary"
              onClick={() => send({ _tag: 'AddOpened' })}
            >
              Add a video
            </Button>
          </EmptyActions>
        )}
      </Empty>
    );
  const namesComputers = hasManyComputers(computers);
  return (
    <List navigable aria-label="Videos">
      {rows.map((one) => {
        const { computer, row } = one;
        const { computerId, name, reachable } = computer;
        const key = videoKey(one);
        const tools = toolsOn(self, computerId);
        const files = self.data.files.value ?? [];
        const line = videoLine(computer, row, tools, files);
        const canPlay = reachable || playsOffline(files, computer, row);
        const waitsForTool = reachable && toolMissing(row, tools) !== null;
        const hasFailed =
          reachable && !waitsForTool && row.status._tag === 'Failed';
        const isDeleting = row.status._tag === 'Deleting';
        const progress = reachable ? shownProgress(row.status) : null;
        return (
          <ListItem key={key} divider="media">
            <ContextMenu
              label={videoTitle(row)}
              disabled={!reachable || isDeleting}
              items={
                <>
                  {row.status._tag === 'Failed' && (
                    <MenuItem
                      onClick={() =>
                        send({
                          _tag: 'RetryAsked',
                          computerId,
                          videoId: row.videoId,
                        })
                      }
                    >
                      <RotateCwIcon aria-hidden /> Try again
                    </MenuItem>
                  )}
                  <MenuItem
                    destructive
                    onClick={() =>
                      send({
                        _tag: 'DeleteOpened',
                        computerId,
                        videoId: row.videoId,
                      })
                    }
                  >
                    <Trash2Icon aria-hidden /> Delete
                  </MenuItem>
                </>
              }
            >
              <button
                {...ROW_DATA}
                type="button"
                disabled={isDeleting}
                aria-current={
                  model.isVideoOpen &&
                  model.opened?.computerId === computerId &&
                  model.opened.videoId === row.videoId
                    ? 'page'
                    : undefined
                }
                className={cn(
                  rowClass({ lines: 2 }),
                  'py-2.5 pointer-fine:py-2.5',
                )}
                onClick={() =>
                  send({
                    _tag: 'VideoOpened',
                    computerId,
                    videoId: row.videoId,
                  })
                }
              >
                <span
                  className={cn(
                    'aspect-video w-24 shrink-0 self-start overflow-hidden rounded-inset bg-muted',
                    (!canPlay || isDeleting) && 'opacity-50',
                  )}
                >
                  {pictures.get(key)}
                </span>
                <ListText>
                  <span className="line-clamp-2 text-control font-medium text-pretty wrap-anywhere">
                    {videoTitle(row)}
                  </span>
                  {row.channel !== null && (
                    <ListCaption>{row.channel}</ListCaption>
                  )}
                  {line !== null && (
                    <span
                      className={cn(
                        'truncate text-caption text-muted-foreground tabular-nums',
                        waitsForTool && 'text-warning',
                        hasFailed && 'text-destructive',
                      )}
                    >
                      {line}
                    </span>
                  )}
                  {progress !== null && (
                    <span className="py-1.5">
                      <Progress value={progress} label={line ?? ''} />
                    </span>
                  )}
                  {namesComputers && (
                    <ListCaption>
                      {reachable ? name : `Can’t reach ${name}`}
                    </ListCaption>
                  )}
                </ListText>
              </button>
            </ContextMenu>
          </ListItem>
        );
      })}
    </List>
  );
}
