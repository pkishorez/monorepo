import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Router } from '@kestack/kabuki/react/routing';
import { GestureProvider, GestureZone } from '@kestack/use-gesture';
import { Header, HeaderTitle } from '@kestack/web-platform/ui/blocks/header';
import { Page } from '@kestack/web-platform/ui/blocks/page';
import {
  Sidebar,
  SidebarContent,
  SidebarHeader,
  SidebarPanel,
  SidebarTrigger,
} from '@kestack/web-platform/ui/blocks/sidebar';
import { Button } from '@kestack/web-platform/ui/components/button';
import { PanelLeftIcon } from 'lucide-react';
import type { routes } from '../../routes.js';
import { appName, isStale, shownSession } from '../shared/index.js';
import type { AppShape } from '../shape.js';
import { Home } from './home.js';
import { SessionLine } from './session-line.js';
import { ThemeToggle } from './theme-toggle.js';

export function Body({
  root,
  data,
  kabukiApps,
}: ViewPropsOf<typeof AppShape> & { readonly kabukiApps: ReactNode }) {
  const { route } = Router.useRouter<typeof routes>();
  const shown = route?._tag === 'KabukiApp' ? route.params.name : null;
  const read = data.sessions.value;
  const title = shown === null ? 'Home' : (appName(read, shown) ?? shown);
  const session = shownSession(read, shown);

  return (
    <div {...root}>
      <GestureProvider>
        <GestureZone className="h-dvh">
          <Sidebar effect="stage" width={320}>
            <div className="flex h-dvh overflow-hidden bg-background">
              <SidebarPanel
                aria-label="DevTools"
                className="md:w-72 md:shrink-0 md:border-r-(length:--hairline) md:border-border"
              >
                <SidebarHeader>DevTools</SidebarHeader>
                <div
                  data-sidebar-scroll
                  className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pt-2 pb-6"
                >
                  {kabukiApps}
                </div>
                <div className="flex justify-end px-2 pt-1 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
                  <ThemeToggle />
                </div>
              </SidebarPanel>
              <SidebarContent className="flex-1">
                <Page
                  scroll={shown === null}
                  header={
                    <Header>
                      <SidebarTrigger
                        aria-label="Open the sidebar"
                        className="md:hidden"
                        render={<Button variant="ghost" size="icon" />}
                      >
                        <PanelLeftIcon aria-hidden />
                      </SidebarTrigger>
                      <HeaderTitle
                        subtitle={
                          session === null ? undefined : (
                            <span className="md:hidden">
                              <SessionLine session={session} />
                            </span>
                          )
                        }
                      >
                        {title}
                      </HeaderTitle>
                      {session !== null && (
                        <span className="hidden max-w-1/2 min-w-0 pe-4 text-caption text-muted-foreground md:flex">
                          <SessionLine session={session} />
                        </span>
                      )}
                    </Header>
                  }
                >
                  {isStale(read) && (
                    <p
                      role="status"
                      className="px-4 py-2 text-caption text-muted-foreground"
                    >
                      Can’t reach DevTools. This is what it said last.
                    </p>
                  )}
                  {shown === null ? <Home read={read} /> : <Router.Outlet />}
                </Page>
              </SidebarContent>
            </div>
          </Sidebar>
        </GestureZone>
      </GestureProvider>
    </div>
  );
}
