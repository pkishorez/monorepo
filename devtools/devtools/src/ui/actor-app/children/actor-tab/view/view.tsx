import { AppWindowIcon, UnplugIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import {
  Empty,
  EmptyDescription,
  EmptyIcon,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import { statusOf } from '../shared/index.js';
import type { TabShape } from '../shape.js';

export function Body({
  root,
  devtools,
  ...self
}: ViewPropsOf<typeof TabShape> & { readonly devtools: ReactNode }) {
  const status = statusOf(self);
  return (
    <div {...root} className="flex min-h-0 flex-1 flex-col">
      {status === 'open' && devtools}
      {status === 'connecting' && (
        <div className="flex min-h-0 flex-1 items-center justify-center">
          <Spinner label="Connecting to the app" />
        </div>
      )}
      {status === 'closed' && (
        <Empty>
          <EmptyIcon>
            <AppWindowIcon />
          </EmptyIcon>
          <EmptyTitle>This tab is closed</EmptyTitle>
          <EmptyDescription>
            Open or reload the app in its browser, and it shows here again.
          </EmptyDescription>
        </Empty>
      )}
      {status === 'unreachable' && (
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
