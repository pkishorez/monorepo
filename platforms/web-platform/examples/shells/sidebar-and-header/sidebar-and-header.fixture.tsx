import { GestureZone } from '@kestack/use-gesture';
import { PanelLeftIcon, PlusIcon, SearchIcon, XIcon } from 'lucide-react';
import { useState } from 'react';
import {
  Header,
  HeaderActions,
  HeaderTitle,
} from '@kestack/web-platform/ui/blocks/header';
import { Page } from '@kestack/web-platform/ui/blocks/page';
import {
  Sidebar,
  SidebarClose,
  SidebarContent,
  SidebarGroup,
  SidebarHeader,
  SidebarLink,
  SidebarPanel,
  SidebarSection,
  SidebarTrigger,
} from '@kestack/web-platform/ui/blocks/sidebar';
import { Button } from '@kestack/web-platform/ui/components/button';

/*
 * Sidebar and header: the shape of docs, dashboards and most tools.
 *
 * Desktop: a sidebar column on the left, the page on the right, its header
 * above what scrolls. Phone: the page fills the screen, the header's
 * button opens the sidebar as a drawer, and a swipe right from anywhere
 * pulls it out; a swipe left, a tap on the page or following a link shuts
 * it. `effect` picks how it opens; here the page slides off it.
 *
 * The sidebar holds anything: here, sections of links, but a list of
 * to-dos or a tree of pages draws the same way. The page is a `Page`,
 * so only its content scrolls, under a header that stays.
 *
 * To adapt: swap what is in the `SidebarPanel`, change `effect` or
 * `breakpoint`, put the app's own buttons in `HeaderActions`.
 */

const SECTIONS = [
  { title: 'Workspace', links: ['Overview', 'Activity', 'Reports'] },
  { title: 'Projects', links: ['Website', 'Mobile app', 'Billing'] },
  { title: 'Settings', links: ['Members', 'Integrations'] },
];

export default function SidebarAndHeader() {
  const [current, setCurrent] = useState('Overview');
  return (
    <GestureZone className="h-dvh">
      <Sidebar effect="reveal">
        <div className="flex h-dvh overflow-hidden bg-muted">
          <SidebarPanel
            aria-label="Menu"
            className="bg-muted md:w-64 md:shrink-0 md:border-r md:border-border"
          >
            <SidebarHeader
              end={
                <SidebarClose
                  aria-label="Close menu"
                  className="md:hidden"
                  render={<Button variant="ghost" size="icon" />}
                >
                  <XIcon aria-hidden />
                </SidebarClose>
              }
            >
              Acme
            </SidebarHeader>
            <div
              data-sidebar-scroll
              className="min-h-0 flex-1 space-y-6 overflow-y-auto overscroll-contain px-2 pb-6"
            >
              {SECTIONS.map((section) => (
                <SidebarSection key={section.title} title={section.title}>
                  <SidebarGroup>
                    {section.links.map((link) => (
                      <SidebarLink
                        key={link}
                        current={link === current}
                        render={
                          <button
                            type="button"
                            className="w-full text-left"
                            onClick={() => setCurrent(link)}
                          />
                        }
                      >
                        {link}
                      </SidebarLink>
                    ))}
                  </SidebarGroup>
                </SidebarSection>
              ))}
            </div>
          </SidebarPanel>
          <SidebarContent className="flex-1">
            <Page
              header={
                <Header>
                  <SidebarTrigger
                    aria-label="Open menu"
                    render={<Button variant="ghost" size="icon" />}
                  >
                    <PanelLeftIcon aria-hidden />
                  </SidebarTrigger>
                  <HeaderTitle subtitle="Acme workspace" className="md:pl-3">
                    {current}
                  </HeaderTitle>
                  <HeaderActions>
                    <Button variant="ghost" size="icon" aria-label="Search">
                      <SearchIcon aria-hidden />
                    </Button>
                    <Button variant="ghost" size="icon" aria-label="New">
                      <PlusIcon aria-hidden />
                    </Button>
                  </HeaderActions>
                </Header>
              }
            >
              <div className="grid gap-3 pt-2 @2xl/page:grid-cols-2">
                {Array.from({ length: 12 }, (_, at) => (
                  <div key={at} className="h-28 rounded-xl bg-foreground/5" />
                ))}
              </div>
            </Page>
          </SidebarContent>
        </div>
      </Sidebar>
    </GestureZone>
  );
}
