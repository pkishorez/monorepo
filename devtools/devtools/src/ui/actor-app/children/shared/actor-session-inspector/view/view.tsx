import { AppWindowIcon, UnplugIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import {
  Empty,
  EmptyDescription,
  EmptyIcon,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import { showing } from '../shared/index.js';
import type { SessionInspectorShape } from '../shape.js';

export function Body({
  root,
  inspector,
  ...self
}: ViewPropsOf<typeof SessionInspectorShape> & {
  readonly inspector: ReactNode;
}) {
  const now = showing(self);
  return (
    <div {...root} className="flex min-h-0 flex-1 flex-col">
      {now === 'reconnecting' && (
        <p
          role="status"
          className="px-4 py-2 text-caption text-muted-foreground"
        >
          Reconnecting to the app…
        </p>
      )}
      {(now === 'open' || now === 'reconnecting') && inspector}
      {now === 'connecting' && (
        <div aria-hidden className="flex flex-col gap-3 p-4">
          <div className="flex gap-2">
            <Skeleton className="h-control w-20 rounded-control" />
            <Skeleton className="h-control w-20 rounded-control" />
            <Skeleton className="h-control w-20 rounded-control" />
            <Skeleton className="h-control w-20 rounded-control" />
          </div>
          <Skeleton className="h-item w-full rounded-control" />
          <Skeleton className="ml-6 h-item w-3/4 rounded-control" />
          <Skeleton className="ml-6 h-item w-3/4 rounded-control" />
          <Skeleton className="ml-12 h-item w-1/2 rounded-control" />
        </div>
      )}
      {now === 'gone' && (
        <Empty>
          <EmptyIcon>
            <AppWindowIcon />
          </EmptyIcon>
          <EmptyTitle>Gone, waiting for {self.props.name}</EmptyTitle>
          <EmptyDescription>
            Open or reload the app in its browser, and it shows here again.
          </EmptyDescription>
        </Empty>
      )}
      {now === 'unreachable' && (
        <Empty>
          <EmptyIcon>
            <UnplugIcon />
          </EmptyIcon>
          <EmptyTitle>Can’t reach DevTools</EmptyTitle>
          <EmptyDescription>
            DevTools isn’t running. Start it again with: devtools
          </EmptyDescription>
        </Empty>
      )}
    </div>
  );
}
