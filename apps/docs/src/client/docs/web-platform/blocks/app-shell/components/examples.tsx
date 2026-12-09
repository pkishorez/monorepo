import { GestureZone } from '@kestack/use-gesture';
import {
  Header,
  HeaderActions,
  HeaderTitle,
} from '@kestack/web-platform/ui/blocks/header';
import { Dock, Page } from '@kestack/web-platform/ui/blocks/page';
import {
  Sidebar,
  SidebarClose,
  SidebarContent,
  SidebarHeader,
  SidebarLink,
  SidebarPanel,
  SidebarTrigger,
} from '@kestack/web-platform/ui/blocks/sidebar';
import {
  TabBar,
  TabBarGroup,
  TabBarItem,
} from '@kestack/web-platform/ui/blocks/tab-bar';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  BellIcon,
  CheckSquareIcon,
  NotebookIcon,
  PanelLeftIcon,
  PlusIcon,
  SettingsIcon,
} from 'lucide-react';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { Panel } from '../../../shared/panel/index.ts';

/*
 * The App Shell's parts, each in a phone-sized box: a Sidebar beside a
 * Page with its Header, and a Tab Bar under a Page. Each box is a drawer
 * at every width, or a phone's foot, so they show the phone's shape on a
 * desk too. Each box's transform makes it what fixed things open in.
 */

function Phone({ children }: { readonly children: ReactNode }) {
  return (
    <div className="relative mx-auto flex h-140 w-90 max-w-full transform-gpu flex-col overflow-hidden rounded-3xl border border-border bg-background">
      {children}
    </div>
  );
}

const ROWS = (count: number) => (
  <div className="space-y-3 pt-2">
    {Array.from({ length: count }, (_, at) => (
      <div key={at} className="h-14 rounded-xl bg-foreground/5" />
    ))}
  </div>
);

export function SidebarShell() {
  const [current, setCurrent] = useState('Inbox');
  return (
    <Panel>
      <GestureZone trapped>
        <Sidebar breakpoint="none" effect="reveal" width={280}>
          <Phone>
            <div className="flex min-h-0 flex-1 bg-muted">
              <SidebarPanel aria-label="Menu" className="bg-muted">
                <SidebarHeader>Mail</SidebarHeader>
                <div className="space-y-0.5 px-2">
                  {['Inbox', 'Drafts', 'Sent', 'Archive'].map((each) => (
                    <SidebarLink
                      key={each}
                      current={each === current}
                      render={
                        <SidebarClose
                          className="w-full text-left"
                          onClick={() => setCurrent(each)}
                        />
                      }
                    >
                      {each}
                    </SidebarLink>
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
                      <HeaderTitle subtitle="ada@example.com">
                        {current}
                      </HeaderTitle>
                      <HeaderActions>
                        <Button variant="ghost" size="icon" aria-label="New">
                          <PlusIcon aria-hidden />
                        </Button>
                      </HeaderActions>
                    </Header>
                  }
                >
                  {ROWS(10)}
                </Page>
              </SidebarContent>
            </div>
          </Phone>
        </Sidebar>
      </GestureZone>
    </Panel>
  );
}

const PLACES = [
  { id: 'Todos', icon: <CheckSquareIcon aria-hidden /> },
  { id: 'Notes', icon: <NotebookIcon aria-hidden /> },
  { id: 'Alerts', icon: <BellIcon aria-hidden /> },
];

export function TabShell() {
  const [current, setCurrent] = useState('Todos');
  return (
    <Panel>
      <Phone>
        <div className="min-h-0 flex-1">
          <Page
            header={
              <Header>
                <HeaderTitle>{current}</HeaderTitle>
              </Header>
            }
            dock={
              <Dock>
                <Button>Add</Button>
              </Dock>
            }
          >
            {ROWS(8)}
          </Page>
        </div>
        <TabBar aria-label="Places">
          <TabBarGroup>
            {PLACES.map((place) => (
              <TabBarItem
                key={place.id}
                aria-label={place.id}
                current={place.id === current}
                onClick={() => setCurrent(place.id)}
              >
                {place.icon}
              </TabBarItem>
            ))}
          </TabBarGroup>
          <TabBarItem
            aria-label="Settings"
            current={current === 'Settings'}
            onClick={() => setCurrent('Settings')}
          >
            <SettingsIcon aria-hidden />
          </TabBarItem>
        </TabBar>
      </Phone>
    </Panel>
  );
}
