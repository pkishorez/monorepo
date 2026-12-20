import { EllipsisIcon, PlayIcon, UnplugIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Freshness } from '@kestack/web-platform/ui/blocks/freshness';
import {
  Header,
  HeaderActions,
  HeaderTitle,
} from '@kestack/web-platform/ui/blocks/header';
import { List } from '@kestack/web-platform/ui/blocks/list';
import { StackBack } from '@kestack/web-platform/ui/blocks/stack';
import { StaleBanner } from '@kestack/web-platform/ui/blocks/stale-banner';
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
import {
  AppMenuItems,
  BuildFailure,
  BuildRow,
  folderName,
} from '../../../view/shared/index.js';
import { appOf, isStale, statusOf } from '../shared/index.js';
import type { FakeAppShape } from '../shape.js';
import { Stage } from './stage.js';

type Self = ViewPropsOf<typeof FakeAppShape> & {
  readonly at: string | null;
  readonly panel: ReactNode;
};

const FLOATING =
  'pointer-events-auto rounded-full bg-popover/90 shadow-md ring-1 ring-border backdrop-blur';

export function Body(self: Self) {
  const { root, props, state, at, panel } = self;
  const app = appOf(self);
  const name = app?.name ?? props.id;
  const isRunning = statusOf(self) === 'running' && state._tag !== 'Stopping';

  return (
    <div {...root} className="relative flex min-h-0 flex-1 flex-col">
      <Header className="max-md:hidden">
        <StackBack label="Back to Fake Apps" />
        <HeaderTitle
          subtitle={
            state._tag === 'Stopping'
              ? 'Stopping…'
              : app && (
                  <>
                    Built <Freshness at={app.builtAt} />
                  </>
                )
          }
        >
          {name}
        </HeaderTitle>
        {isRunning && (
          <HeaderActions>
            <More {...self} />
          </HeaderActions>
        )}
      </Header>
      <div className="pointer-events-none absolute inset-x-3 top-[max(0.75rem,var(--safe-top,env(safe-area-inset-top)))] z-sticky flex items-center gap-2 md:hidden">
        <div className={FLOATING}>
          <StackBack label="Back to Fake Apps" />
        </div>
        {isRunning && (
          <>
            <div className={`ml-auto ${FLOATING}`}>
              <More {...self} />
            </div>
            <Drawer>
              <DrawerTrigger
                render={
                  <Button variant="surface" className={`${FLOATING} px-4`} />
                }
              >
                Panel
              </DrawerTrigger>
              <DrawerContent className="h-[calc(100dvh-3rem)]">
                <DrawerTitle>{name}</DrawerTitle>
                <div className="-mx-5 -mb-[max(1rem,var(--safe-bottom,env(safe-area-inset-bottom)))] flex min-h-0 flex-1 flex-col">
                  {panel}
                </div>
              </DrawerContent>
            </Drawer>
          </>
        )}
      </div>
      <Notices {...self} />
      {isRunning && app ? (
        <Resizable
          orientation="horizontal"
          className="min-h-0 flex-1 max-md:*:first:hidden!"
        >
          <ResizablePanel
            id="panel"
            defaultSize="40%"
            minSize={320}
            className="flex flex-col"
          >
            {panel}
          </ResizablePanel>
          <ResizableHandle className="max-md:hidden" />
          <ResizablePanel id="app" minSize={360}>
            <Stage app={app} at={at} />
          </ResizablePanel>
        </Resizable>
      ) : (
        state._tag !== 'Stopping' && <Absent {...self} />
      )}
    </div>
  );
}

function More(self: Self) {
  const { state, send } = self;
  const app = appOf(self);
  if (app === undefined) return null;
  return (
    <Menu>
      <MenuTrigger
        aria-label={`More for ${app.name}`}
        render={<Button size="icon" variant="ghost" />}
      >
        <EllipsisIcon aria-hidden />
      </MenuTrigger>
      <MenuContent align="end">
        <AppMenuItems
          app={app}
          onRebuild={
            state._tag === 'Rebuilding'
              ? undefined
              : () => send({ _tag: 'RebuildAsked' })
          }
          onStop={() => send({ _tag: 'StopAsked' })}
        />
      </MenuContent>
    </Menu>
  );
}

function Notices(self: Self) {
  const { model, state, send } = self;
  return (
    <div className="flex flex-col gap-3 px-4 pb-3 empty:hidden max-md:pt-[calc(max(0.75rem,var(--safe-top,env(safe-area-inset-top)))+3.5rem)] md:px-6">
      {isStale(self) && (
        <StaleBanner variant="failed">
          Can’t reach DevTools. This is what it said last.
        </StaleBanner>
      )}
      {model.unstopped !== null && (
        <StaleBanner
          variant="failed"
          action={{
            label: 'Try again',
            onClick: () => send({ _tag: 'StopAsked' }),
          }}
        >
          Couldn’t stop it. {model.unstopped}
        </StaleBanner>
      )}
      {state._tag === 'Rebuilding' && (
        <List aria-label="Build">
          <BuildRow
            folder={state.folder}
            line={state.line}
            onCancel={() => send({ _tag: 'RebuildCancelled' })}
          />
        </List>
      )}
      {state._tag === 'Failed' && (
        <BuildFailure
          title={`Couldn’t rebuild ${folderName(state.folder)}`}
          message={state.message}
          onRetry={() => send({ _tag: 'RebuildAsked' })}
          onDismiss={() => send({ _tag: 'Dismissed' })}
        />
      )}
    </div>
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
        <EmptyTitle>This app isn’t running</EmptyTitle>
        <EmptyDescription>Start it again from Fake Apps.</EmptyDescription>
      </Empty>
    );
  return null;
}
