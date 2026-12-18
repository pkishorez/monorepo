import { useState } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { GestureProvider, GestureZone } from '@kestack/use-gesture';
import {
  Header,
  HeaderActions,
  HeaderTitle,
} from '@kestack/web-platform/ui/blocks/header';
import { Page } from '@kestack/web-platform/ui/blocks/page';
import {
  Sidebar,
  SidebarContent,
  SidebarHeader,
  SidebarPanel,
  SidebarSection,
  SidebarTrigger,
} from '@kestack/web-platform/ui/blocks/sidebar';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Empty,
  EmptyDescription,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import { ChevronsUpDownIcon, PanelLeftIcon } from 'lucide-react';
import { currentOf, nameOf, projectNameOf } from '../logic/shared/index.js';
import type { WorktreeShape } from '../logic/shared/index.js';
import { BranchDialog } from './branch-dialog.js';
import { RemoveDrawer } from './remove-drawer.js';
import { SwitchDrawer } from './switch-drawer.js';

type Asking = 'switch' | 'branch' | 'remove' | null;

export function Body({
  root,
  model,
  state,
  send,
}: ViewPropsOf<typeof WorktreeShape>) {
  const [asking, setAsking] = useState<Asking>(null);
  const close = (open: boolean) => {
    if (!open) setAsking(null);
  };
  const current = currentOf(model);
  const project = projectNameOf(model);
  const refusal = state._tag === 'Viewing' ? state.refusal : null;

  return (
    <div {...root}>
      <GestureProvider>
        <GestureZone className="h-dvh">
          <Sidebar effect="stage" width={320}>
            <div className="flex h-dvh overflow-hidden bg-background">
              <SidebarPanel
                aria-label="Worktree"
                className="md:w-72 md:shrink-0 md:border-r-(length:--hairline) md:border-border"
              >
                <SidebarHeader>
                  {project ?? <Skeleton className="h-5 w-28" />}
                </SidebarHeader>
                <div
                  data-sidebar-scroll
                  className="min-h-0 flex-1 space-y-6 overflow-y-auto overscroll-contain px-2 pt-2 pb-6"
                >
                  <SidebarSection title="Worktree">
                    <Button
                      variant="ghost"
                      className="w-full justify-between"
                      disabled={model.worktrees === null}
                      onClick={() => setAsking('switch')}
                    >
                      <span className="min-w-0 truncate">
                        {current === null ? model.path : nameOf(current)}
                      </span>
                      <ChevronsUpDownIcon aria-hidden />
                    </Button>
                  </SidebarSection>
                </div>
              </SidebarPanel>
              <SidebarContent className="flex-1">
                <Page
                  header={
                    <Header>
                      <SidebarTrigger
                        aria-label="Open the sidebar"
                        className="md:hidden"
                        render={<Button variant="ghost" size="icon" />}
                      >
                        <PanelLeftIcon aria-hidden />
                      </SidebarTrigger>
                      <HeaderTitle subtitle={model.path}>
                        {current === null ? 'Worktree' : nameOf(current)}
                      </HeaderTitle>
                      {current?.removable === true && (
                        <HeaderActions>
                          <Button
                            variant="quiet"
                            size="sm"
                            onClick={() => setAsking('remove')}
                          >
                            Remove
                          </Button>
                        </HeaderActions>
                      )}
                    </Header>
                  }
                >
                  <div className="pt-5">
                    {state._tag === 'Unreadable' ? (
                      <Empty>
                        <EmptyTitle>Can’t read this worktree</EmptyTitle>
                        <EmptyDescription>{state.message}</EmptyDescription>
                      </Empty>
                    ) : (
                      <Empty>
                        <EmptyTitle>Nothing here yet</EmptyTitle>
                        <EmptyDescription>
                          What DevTools shows of a worktree comes next.
                        </EmptyDescription>
                      </Empty>
                    )}
                    {refusal !== null && (
                      <p
                        role="alert"
                        className="mt-4 text-label text-destructive"
                      >
                        {refusal}
                      </p>
                    )}
                  </div>
                </Page>
              </SidebarContent>
            </div>
          </Sidebar>
        </GestureZone>
      </GestureProvider>
      <SwitchDrawer
        open={asking === 'switch'}
        onOpenChange={close}
        worktrees={model.worktrees ?? []}
        current={model.path}
        onPick={(path) => {
          setAsking(null);
          send({ _tag: 'Switched', path });
        }}
        onNew={() => {
          setAsking('branch');
          send({ _tag: 'BranchesAsked' });
        }}
      />
      <BranchDialog
        open={asking === 'branch'}
        onOpenChange={close}
        branches={model.branches}
        adding={state._tag === 'Adding' ? state.branch : null}
        onPick={(branch) => send({ _tag: 'AddAsked', branch })}
      />
      <RemoveDrawer
        open={asking === 'remove'}
        onOpenChange={close}
        name={current === null ? '' : nameOf(current)}
        removing={state._tag === 'Removing'}
        onRemove={() => {
          setAsking(null);
          send({ _tag: 'RemoveAsked' });
        }}
      />
    </div>
  );
}
