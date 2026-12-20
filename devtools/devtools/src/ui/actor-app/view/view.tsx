import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Router } from '@kestack/kabuki/react/routing';
import { GestureProvider, GestureZone } from '@kestack/use-gesture';
import { Header, HeaderTitle } from '@kestack/web-platform/ui/blocks/header';
import { Page } from '@kestack/web-platform/ui/blocks/page';
import { Stack } from '@kestack/web-platform/ui/blocks/stack';
import {
  Sidebar,
  SidebarContent,
  SidebarHeader,
  SidebarLink,
  SidebarPanel,
  SidebarSection,
  SidebarTrigger,
} from '@kestack/web-platform/ui/blocks/sidebar';
import { Button } from '@kestack/web-platform/ui/components/button';
import { PanelLeftIcon } from 'lucide-react';
import { routes } from '../../routes.js';
import { openOf, projectOf, projectsIn } from '../shared/index.js';
import type { AppShape } from '../shape.js';
import { ThemeToggle } from './theme-toggle.js';

const TITLES = { Home: 'Home', FakeApps: 'Fake Apps' } as const;

interface Slots {
  readonly projects: ReactNode;
  readonly addProject: ReactNode;
  readonly fakeApps: ReactNode;
  readonly start: ReactNode;
}

export function Body({
  root,
  data,
  send,
  projects,
  addProject,
  fakeApps,
  start,
}: ViewPropsOf<typeof AppShape> & Slots) {
  const { route } = Router.useRouter<typeof routes>();
  const inFakeApp = route?._tag === 'FakeApp';
  const at = route?._tag === 'FakeApp' ? 'FakeApps' : (route?._tag ?? null);
  const tabs = openOf({ data });
  const shown = route?._tag === 'Tab' ? route.params.name : null;
  const project = route?._tag === 'Project' ? route.params.id : null;
  const reviewing = route?._tag === 'Project' && route.child !== null;
  const kept = projectsIn({ data });
  const title =
    at === null
      ? 'DevTools'
      : at === 'Tab'
        ? (openOf({ data }).find(({ name }) => name === shown)?.app ??
          'Open tab')
        : at === 'Project'
          ? (projectOf({ data }, project ?? '')?.name ?? 'Project')
          : TITLES[at];

  return (
    <div {...root}>
      <GestureProvider>
        <GestureZone className="flex h-dvh">
          <Stack
            onBack={() => send({ _tag: 'FakeAppsOpened' })}
            over={inFakeApp && <Router.Outlet />}
          >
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
                    {kept.length > 0 && (
                      <SidebarSection title="Projects">
                        {kept.map(({ id, name }) => (
                          <SidebarLink
                            key={id}
                            current={project === id}
                            render={<Router.Link to={routes.Project({ id })} />}
                          >
                            {name}
                          </SidebarLink>
                        ))}
                      </SidebarSection>
                    )}
                    {tabs.length > 0 && (
                      <SidebarSection title="Open tabs">
                        {tabs.map(({ name, app, leftAt }) => (
                          <SidebarLink
                            key={name}
                            current={shown === name}
                            render={<Router.Link to={routes.Tab({ name })} />}
                            className={
                              leftAt === null ? undefined : 'opacity-50'
                            }
                          >
                            <span className="min-w-0 flex-1 truncate">
                              {app}
                            </span>
                            <span className="ml-3 shrink-0 text-caption text-muted-foreground">
                              {name}
                            </span>
                          </SidebarLink>
                        ))}
                      </SidebarSection>
                    )}
                  </div>
                  <div className="flex justify-end px-2 pt-1 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
                    <ThemeToggle />
                  </div>
                </SidebarPanel>
                <SidebarContent className="flex-1">
                  <Page
                    scroll={at !== 'Tab' && !reviewing}
                    contentClassName={
                      at === 'Home' || (at === 'Project' && !reviewing)
                        ? 'max-w-5xl'
                        : undefined
                    }
                    dock={
                      (at === 'FakeApps' && start) ||
                      (at === 'Home' && addProject)
                    }
                    header={
                      <Header className={reviewing ? 'md:hidden' : undefined}>
                        <SidebarTrigger
                          aria-label="Open the sidebar"
                          className="md:hidden"
                          render={<Button variant="ghost" size="icon" />}
                        >
                          <PanelLeftIcon aria-hidden />
                        </SidebarTrigger>
                        <HeaderTitle>{title}</HeaderTitle>
                      </Header>
                    }
                  >
                    {at === 'Home' && projects}
                    {at === 'FakeApps' && fakeApps}
                    {!inFakeApp && <Router.Outlet />}
                  </Page>
                </SidebarContent>
              </div>
            </Sidebar>
          </Stack>
        </GestureZone>
      </GestureProvider>
    </div>
  );
}
