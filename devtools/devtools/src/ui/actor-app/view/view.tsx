import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Router } from '@kestack/kabuki/react/routing';
import { GestureProvider, GestureZone } from '@kestack/use-gesture';
import { Header, HeaderTitle } from '@kestack/web-platform/ui/blocks/header';
import { Page } from '@kestack/web-platform/ui/blocks/page';
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarHeader,
  SidebarLink,
  SidebarPanel,
  SidebarSection,
  SidebarTrigger,
} from '@kestack/web-platform/ui/blocks/sidebar';
import { Button } from '@kestack/web-platform/ui/components/button';
import { ExternalLinkIcon, PanelLeftIcon } from 'lucide-react';
import { routes } from '../../routes.js';
import type { AppShape } from '../logic/shared/index.js';

const TITLES = { Home: 'Home', FakeApps: 'Fake Apps' } as const;

interface Slots {
  readonly running:
    | ReadonlyArray<{
        readonly id: string;
        readonly name: string;
        readonly url: string;
      }>
    | undefined;
  readonly home: ReactNode;
  readonly fakeApps: ReactNode;
  readonly start: ReactNode;
}

export function Body({
  root,
  running = [],
  home,
  fakeApps,
  start,
}: ViewPropsOf<typeof AppShape> & Slots) {
  const { route } = Router.useRouter<typeof routes>();
  const at = route?._tag ?? null;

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
                  className="min-h-0 flex-1 space-y-6 overflow-y-auto overscroll-contain px-2 pt-2 pb-6"
                >
                  <SidebarSection title="Pages">
                    <SidebarLink
                      current={at === 'Home'}
                      render={<Router.Link to={routes.Home()} />}
                    >
                      {TITLES.Home}
                    </SidebarLink>
                    <SidebarLink
                      current={at === 'FakeApps'}
                      render={<Router.Link to={routes.FakeApps()} />}
                    >
                      {TITLES.FakeApps}
                    </SidebarLink>
                  </SidebarSection>
                  {running.length > 0 && (
                    <SidebarSection title="Running apps">
                      <SidebarGroup>
                        {running.map(({ id, name, url }) => (
                          <SidebarLink
                            key={id}
                            href={url}
                            target="_blank"
                            rel="noreferrer"
                          >
                            <span className="min-w-0 flex-1 truncate">
                              {name}
                            </span>
                            <ExternalLinkIcon
                              aria-label="Opens in a new tab"
                              className="ml-2 size-4 shrink-0"
                            />
                          </SidebarLink>
                        ))}
                      </SidebarGroup>
                    </SidebarSection>
                  )}
                </div>
              </SidebarPanel>
              <SidebarContent className="flex-1">
                <Page
                  dock={at === 'FakeApps' && start}
                  header={
                    <Header>
                      <SidebarTrigger
                        aria-label="Open the sidebar"
                        className="md:hidden"
                        render={<Button variant="ghost" size="icon" />}
                      >
                        <PanelLeftIcon aria-hidden />
                      </SidebarTrigger>
                      <HeaderTitle>
                        {at === null ? 'DevTools' : TITLES[at]}
                      </HeaderTitle>
                    </Header>
                  }
                >
                  {at === 'Home' && home}
                  {at === 'FakeApps' && fakeApps}
                  <Router.Outlet />
                </Page>
              </SidebarContent>
            </div>
          </Sidebar>
        </GestureZone>
      </GestureProvider>
    </div>
  );
}
