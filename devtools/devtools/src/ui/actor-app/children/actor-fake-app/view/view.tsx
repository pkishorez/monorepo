import { EllipsisIcon, PlayIcon, UnplugIcon } from 'lucide-react';
import { cn } from '@kestack/web-platform/ui/foundations';
import { StackBack } from '@kestack/web-platform/ui/blocks/stack';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Drawer,
  DrawerContent,
  DrawerTitle,
  DrawerTrigger,
} from '@kestack/web-platform/ui/components/drawer';
import {
  Empty,
  EmptyDescription,
  EmptyIcon,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import {
  Menu,
  MenuContent,
  MenuTrigger,
} from '@kestack/web-platform/ui/components/menu';
import {
  Resizable,
  ResizableHandle,
  ResizablePanel,
} from '@kestack/web-platform/ui/components/resizable';
import { whereLine } from '../../../view/shared/index.js';
import { shownOf, statusOf } from '../shared/index.js';
import { BuildLine, BuildReason, RebuildButton } from './build.js';
import type { Self } from './self.js';
import { AppItems, AppWindow, RULE } from './window.js';

export function Body(self: Self) {
  const { root, panel } = self;
  const app = shownOf(self);

  return (
    <div {...root} className="relative flex min-h-0 flex-1 flex-col">
      {app ? (
        <>
          <div
            className={`@container relative flex h-12 shrink-0 items-center gap-1 pr-2 pl-1 md:hidden ${RULE}`}
          >
            <StackBack label="Back to Fake Apps" />
            <Title app={app} />
            <BuildReason {...self} />
            {
              <>
                <RebuildButton {...self} />
                <More {...self} app={app} />
                <Drawer>
                  <DrawerTrigger
                    render={<Button size="sm" variant="secondary" />}
                  >
                    Panel
                  </DrawerTrigger>
                  <DrawerContent className="h-[calc(100dvh-3rem)]">
                    <DrawerTitle className="sr-only">{`${app.name}’s Panel`}</DrawerTitle>
                    <div className="-mx-5 pt-4 -mb-[max(1rem,var(--safe-bottom,env(safe-area-inset-bottom)))] flex min-h-0 flex-1 flex-col">
                      {panel}
                    </div>
                  </DrawerContent>
                </Drawer>
              </>
            }
            <BuildLine {...self} />
          </div>
          <Resizable
            orientation="horizontal"
            className="min-h-0 flex-1 max-md:*:first:hidden!"
          >
            <ResizablePanel
              id="panel"
              defaultSize="36%"
              minSize={320}
              className="flex flex-col"
            >
              <div className="flex h-12 shrink-0 items-center gap-1 pr-4 pl-1">
                <StackBack label="Back to Fake Apps" />
                <Title app={app} />
              </div>
              {panel}
            </ResizablePanel>
            <ResizableHandle className="max-md:hidden" />
            <ResizablePanel id="app" minSize={360}>
              <AppWindow {...self} app={app} />
            </ResizablePanel>
          </Resizable>
        </>
      ) : (
        <>
          <div className="flex h-12 shrink-0 items-center pl-1">
            <StackBack label="Back to Fake Apps" />
          </div>
          <Absent {...self} />
        </>
      )}
    </div>
  );
}

function Title({
  app,
}: {
  readonly app: NonNullable<ReturnType<typeof shownOf>>;
}) {
  return (
    <div className="min-w-0 flex-1">
      <h1 className="truncate text-control font-medium">{app.name}</h1>
      <p
        className={cn(
          'truncate text-caption text-muted-foreground',
          !app.where.found && 'text-destructive',
        )}
      >
        {whereLine(app.where)}
      </p>
    </div>
  );
}

function More(
  self: Self & { readonly app: NonNullable<ReturnType<typeof shownOf>> },
) {
  return (
    <Menu>
      <MenuTrigger
        aria-label={`More for ${self.app.name}`}
        render={<Button size="icon" variant="ghost" />}
      >
        <EllipsisIcon aria-hidden />
      </MenuTrigger>
      <MenuContent align="end">
        <AppItems {...self} />
      </MenuContent>
    </Menu>
  );
}

function Absent(self: Self) {
  const status = statusOf(self);
  if (status === 'unreachable')
    return (
      <Empty>
        <EmptyIcon>
          <UnplugIcon />
        </EmptyIcon>
        <EmptyTitle>Can’t reach DevTools</EmptyTitle>
        <EmptyDescription>
          DevTools isn’t running. Start it again with: devtools
        </EmptyDescription>
      </Empty>
    );
  if (status === 'gone')
    return (
      <Empty>
        <EmptyIcon>
          <PlayIcon />
        </EmptyIcon>
        <EmptyTitle>DevTools doesn’t keep this app</EmptyTitle>
        <EmptyDescription>Add it again from Fake Apps.</EmptyDescription>
      </Empty>
    );
  return null;
}
