import {
  ChevronLeftIcon,
  ExternalLinkIcon,
  FileSearchIcon,
} from 'lucide-react';
import { StaleBanner } from '@kestack/web-platform/ui/blocks/stale-banner';
import { Stack } from '@kestack/web-platform/ui/blocks/stack';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Empty,
  EmptyDescription,
  EmptyIcon,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@kestack/web-platform/ui/components/segmented-control';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import type { ShownSchema } from '../shape.js';
import { bannerOf, changedOf, progressIn, readOf } from '../shared/index.js';
import { DiffScreen } from './diff.js';
import type { Self } from './self.js';
import { Tree } from './tree.js';

type Shown = typeof ShownSchema.Type;

export function Body(self: Self) {
  const { root, model, send } = self;
  return (
    <div {...root} className="flex min-h-0 flex-1 flex-col">
      <Stack
        wide="panel"
        onBack={() => send({ _tag: 'DiffClosed' })}
        over={model.opened !== null && <DiffScreen {...self} />}
      >
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          <div className="mx-auto flex w-full max-w-3xl flex-col gap-3 px-4 pb-8 md:px-8">
            <Head {...self} />
            <Files {...self} />
          </div>
        </div>
      </Stack>
    </div>
  );
}

function Head(self: Self) {
  const { send } = self;
  const changed = changedOf(self);
  return (
    <div className="flex min-h-11 items-center gap-2 pt-1">
      <Button
        variant="ghost"
        size="icon"
        aria-label="Back to the Project"
        onClick={() => send({ _tag: 'Closed' })}
      >
        <ChevronLeftIcon aria-hidden />
      </Button>
      <div className="flex min-w-0 flex-1 flex-col">
        {changed === undefined ? (
          <Skeleton className="h-4 w-56" />
        ) : (
          <>
            <span className="truncate text-control font-medium">
              {changed.title}
            </span>
            <span className="truncate font-mono text-caption text-muted-foreground">
              {changed.range}
            </span>
          </>
        )}
      </div>
      {changed?.url != null && (
        <Button
          variant="quiet"
          size="sm"
          render={<a href={changed.url} target="_blank" rel="noreferrer" />}
        >
          GitHub
          <ExternalLinkIcon aria-hidden />
        </Button>
      )}
    </div>
  );
}

function Files(self: Self) {
  const { props, model, send } = self;
  const read = readOf(self, 'files');
  if (props.source === null)
    return (
      <Nothing title="Nothing to review here">
        This address names no pull request, worktree or comparison. Go back to
        the Project and choose one.
      </Nothing>
    );
  if (read._tag === 'Pending') return <Loading />;
  if (read._tag === 'Failure' && read.value === null)
    return (
      <Nothing title="Can’t read the changes">{read.error.message}</Nothing>
    );
  if (progressIn(self).total === 0)
    return (
      <Nothing title="No changes">
        Nothing differs here. Choose another source on the Project.
      </Nothing>
    );
  return (
    <>
      {read._tag === 'Failure' && (
        <StaleBanner variant="failed">
          {read.error.message} This is what it said last.
        </StaleBanner>
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p
          role="status"
          className="text-caption text-muted-foreground tabular-nums"
        >
          {bannerOf(self)}
        </p>
        <SegmentedControl<Shown>
          size="sm"
          aria-label="Unchanged files"
          value={model.shown}
          onValueChange={(shown: Shown | null) => {
            if (shown !== null) send({ _tag: 'ShownChosen', shown });
          }}
        >
          <SegmentedControlItem value="all" className="flex-auto">
            Dim unchanged
          </SegmentedControlItem>
          <SegmentedControlItem value="changes" className="flex-auto">
            Changes only
          </SegmentedControlItem>
        </SegmentedControl>
      </div>
      <Tree {...self} />
    </>
  );
}

function Nothing({
  title,
  children,
}: {
  readonly title: string;
  readonly children: string;
}) {
  return (
    <Empty>
      <EmptyIcon>
        <FileSearchIcon />
      </EmptyIcon>
      <EmptyTitle>{title}</EmptyTitle>
      <EmptyDescription>{children}</EmptyDescription>
    </Empty>
  );
}

function Loading() {
  return (
    <div aria-busy className="flex flex-col gap-2 pt-2">
      <Skeleton className="h-3 w-48" />
      {[0, 1, 2, 3].map((key) => (
        <Skeleton key={key} className="h-11 w-full" />
      ))}
    </div>
  );
}
