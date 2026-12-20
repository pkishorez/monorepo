import { CircleCheckIcon, GitBranchIcon } from 'lucide-react';
import {
  List,
  ListItem,
  ListText,
  ListTitle,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { StaleBanner } from '@kestack/web-platform/ui/blocks/stale-banner';
import { Badge } from '@kestack/web-platform/ui/components/badge';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Empty,
  EmptyDescription,
  EmptyIcon,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import { Lines } from '../../../view/shared/index.js';
import { cleanLineOf, readOf, worktreesOf } from '../shared/index.js';
import type { Self } from './self.js';

const counted = (count: number, one: string) =>
  `${count} ${count === 1 ? one : `${one}s`}`;

export function UncommittedTab(self: Self) {
  const { send } = self;
  const read = readOf(self, 'uncommitted');
  const { dirty, clean } = worktreesOf(self);
  const line = cleanLineOf(clean.map(({ name }) => name));
  if (read._tag === 'Pending') return <Loading />;
  return (
    <div className="flex flex-col gap-3 pt-3">
      {read._tag === 'Failure' && (
        <StaleBanner variant="failed">{read.error.message}</StaleBanner>
      )}
      {dirty.length === 0 ? (
        <Empty>
          <EmptyIcon>
            <CircleCheckIcon />
          </EmptyIcon>
          <EmptyTitle>Nothing uncommitted</EmptyTitle>
          <EmptyDescription>
            Every worktree matches its last commit. Changes made in one show
            here, ready to review.
          </EmptyDescription>
        </Empty>
      ) : (
        <List aria-label="Worktrees with changes">
          {dirty.map((worktree) => (
            <ListItem key={worktree.folder}>
              <div className={rowClass({ lines: 2, press: false })}>
                <GitBranchIcon
                  aria-hidden
                  className="size-4 shrink-0 text-muted-foreground"
                />
                <ListText>
                  <ListTitle>
                    {worktree.name}
                    {worktree.main && (
                      <Badge variant="outline" className="ml-2">
                        main
                      </Badge>
                    )}
                  </ListTitle>
                  <span className="truncate text-caption text-muted-foreground">
                    {worktree.branch ?? 'detached'} ·{' '}
                    {counted(worktree.files, 'file')} ·{' '}
                    {counted(worktree.folders, 'folder')}
                  </span>
                </ListText>
                <span className="max-sm:hidden">
                  <Lines added={worktree.added} removed={worktree.removed} />
                </span>
                <Button
                  size="sm"
                  onClick={() =>
                    send({
                      _tag: 'ReviewAsked',
                      source: {
                        _tag: 'Uncommitted',
                        worktree: worktree.folder,
                      },
                    })
                  }
                >
                  Review
                </Button>
              </div>
            </ListItem>
          ))}
        </List>
      )}
      {line !== null && (
        <p className="text-caption text-muted-foreground">{line}</p>
      )}
    </div>
  );
}

function Loading() {
  return (
    <div aria-busy className="pt-3">
      <List aria-label="Worktrees with changes">
        {[0, 1].map((key) => (
          <ListItem key={key}>
            <div className={rowClass({ lines: 2, press: false })}>
              <ListText>
                <Skeleton className="h-4 w-32" />
                <Skeleton className="mt-1 h-3 w-48" />
              </ListText>
              <Skeleton className="h-8 w-20" />
            </div>
          </ListItem>
        ))}
      </List>
    </div>
  );
}
