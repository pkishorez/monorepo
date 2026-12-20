import {
  ChevronLeftIcon,
  ExternalLinkIcon,
  FileSearchIcon,
  RefreshCwIcon,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { useShortcut } from '@kestack/web-platform/ui/blocks/page';
import { Stack } from '@kestack/web-platform/ui/blocks/stack';
import { StaleBanner } from '@kestack/web-platform/ui/blocks/stale-banner';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Empty,
  EmptyDescription,
  EmptyIcon,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import {
  Resizable,
  ResizableHandle,
  ResizablePanel,
  useDefaultLayout,
} from '@kestack/web-platform/ui/components/resizable';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import { useLarge } from '@kestack/web-platform/ui/foundations';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import type { ReviewShape } from '../shape.js';
import { reloadingOf, valueOf, verdictOf } from '../shared/index.js';
import { Ready, ReviewButton, VerdictDialog } from './verdict.js';

type Self = ViewPropsOf<typeof ReviewShape> & {
  readonly tree: ReactNode;
  readonly progress: ReactNode;
  readonly opened: ReactNode;
};

export function Body(self: Self) {
  const { root, props, model, send } = self;
  const large = useLarge();
  useShortcut('j', () => send({ _tag: 'NextAsked' }), model.opened === null);
  const panel = verdictOf(self, Date.now());
  return (
    <div {...root} className="flex min-h-0 flex-1 flex-col">
      {panel !== null && <VerdictDialog {...self} panel={panel} />}
      {props.source === null ? (
        <>
          <Head {...self} />
          <Empty>
            <EmptyIcon>
              <FileSearchIcon />
            </EmptyIcon>
            <EmptyTitle>Nothing to review here</EmptyTitle>
            <EmptyDescription>
              This address names no pull request, worktree or comparison. Go
              back to the Project and choose one.
            </EmptyDescription>
          </Empty>
        </>
      ) : large ? (
        <>
          <Head {...self} />
          <Split {...self} />
        </>
      ) : (
        <Stack
          wide="page"
          onBack={() => send({ _tag: 'DiffClosed' })}
          over={self.opened}
        >
          <div className="flex min-h-0 flex-1 flex-col">
            <Head {...self} />
            {self.tree}
          </div>
        </Stack>
      )}
    </div>
  );
}

function Split(self: Self) {
  const layout = useDefaultLayout({ id: 'review' });
  return (
    <Resizable
      orientation="horizontal"
      className="min-h-0 flex-1 border-t-(length:--hairline) border-border"
      defaultLayout={layout.defaultLayout}
      onLayoutChanged={layout.onLayoutChanged}
    >
      <ResizablePanel
        id="tree"
        defaultSize={300}
        minSize={220}
        className="flex flex-col"
      >
        {self.tree}
      </ResizablePanel>
      <ResizableHandle />
      <ResizablePanel id="diff" minSize={360} className="flex flex-col">
        {self.opened ?? (
          <Empty>
            <EmptyIcon>
              <FileSearchIcon />
            </EmptyIcon>
            <EmptyTitle>Choose a file</EmptyTitle>
            <EmptyDescription>
              Its diff opens here. Review on a folder opens its files one under
              another. j and k step through the files.
            </EmptyDescription>
          </Empty>
        )}
      </ResizablePanel>
    </Resizable>
  );
}

function Head(self: Self) {
  const { data, state, send } = self;
  const changed = valueOf(data.files.value);
  const panel = verdictOf(self, Date.now());
  return (
    <>
      <div className="flex h-12 shrink-0 items-center gap-2 pr-3 pl-1">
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
              <span className="truncate font-mono text-caption text-muted-foreground max-sm:hidden">
                {changed.range}
              </span>
            </>
          )}
        </div>
        {self.progress}
        {panel !== null && <ReviewButton {...self} panel={panel} />}
        <Button
          variant="quiet"
          size="icon"
          aria-label="Reload"
          aria-busy={reloadingOf(self)}
          disabled={self.state._tag === 'Reloading'}
          onClick={() => send({ _tag: 'ReloadAsked' })}
        >
          {reloadingOf(self) ? (
            <span className="relative flex size-4 items-center justify-center">
              <RefreshCwIcon aria-hidden className="late-out absolute" />
              <Spinner label="Reloading" className="late absolute" />
            </span>
          ) : (
            <RefreshCwIcon aria-hidden />
          )}
        </Button>
        {changed?.url != null && (
          <Button
            variant="quiet"
            size="sm"
            render={<a href={changed.url} target="_blank" rel="noreferrer" />}
          >
            <span className="max-sm:sr-only">GitHub</span>
            <ExternalLinkIcon aria-hidden />
          </Button>
        )}
      </div>
      {panel?.ready === true && <Ready {...self} panel={panel} />}
      {state._tag === 'ReloadFailed' && (
        <div className="flex shrink-0 items-center gap-2 px-3 pb-2">
          <div className="min-w-0 flex-1">
            <StaleBanner variant="failed">
              <span className="[overflow-wrap:anywhere]">{state.message}</span>
              <span className="block">This is what it showed before.</span>
            </StaleBanner>
          </div>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => send({ _tag: 'ReloadAsked' })}
          >
            Retry
          </Button>
        </div>
      )}
    </>
  );
}
