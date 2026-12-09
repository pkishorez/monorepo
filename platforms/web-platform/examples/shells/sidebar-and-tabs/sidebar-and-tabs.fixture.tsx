import { GestureZone } from '@kestack/use-gesture';
import {
  CalendarIcon,
  InboxIcon,
  ListIcon,
  PanelLeftIcon,
  SettingsIcon,
} from 'lucide-react';
import { useState } from 'react';
import { Header, HeaderTitle } from '@kestack/web-platform/ui/blocks/header';
import { Page } from '@kestack/web-platform/ui/blocks/page';
import {
  Sidebar,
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

/*
 * A sidebar of lists and a tab bar of views together: the shape of a
 * to-do or mail app, where the sidebar picks what to look at, and the tabs
 * how to look at it.
 *
 * Phone: the tab bar sits at the foot of the page, the header's button
 * opens the sidebar, and the page shrinks back into a card as it does
 * (`effect="scale"`), the tab bar going with it. Desktop: the sidebar is a
 * column, and the tab bar stays at the foot of the page beside it.
 *
 * The sidebar is not navigation here: it is the app's own list, of to-do
 * lists, with a count beside each. It takes anything.
 *
 * To adapt: put the tab bar in the header from `md` instead, or hide it
 * there and show the views as a segmented control.
 */

const LISTS = [
  { name: 'Groceries', count: 6 },
  { name: 'Work', count: 12 },
  { name: 'Trip to Lisbon', count: 3 },
  { name: 'Reading', count: 9 },
];

const VIEWS = [
  { id: 'inbox', label: 'Inbox', icon: <InboxIcon aria-hidden /> },
  { id: 'list', label: 'List', icon: <ListIcon aria-hidden /> },
  { id: 'calendar', label: 'Calendar', icon: <CalendarIcon aria-hidden /> },
];

export default function SidebarAndTabs() {
  const [list, setList] = useState('Groceries');
  const [view, setView] = useState('inbox');
  return (
    <GestureZone className="h-dvh">
      <Sidebar effect="scale">
        <div className="flex h-dvh overflow-hidden bg-muted">
          <SidebarPanel
            aria-label="Lists"
            className="bg-muted md:w-64 md:shrink-0 md:border-r md:border-border"
          >
            <SidebarHeader>Lists</SidebarHeader>
            <div className="space-y-0.5 px-2">
              {LISTS.map((each) => (
                <SidebarLink
                  key={each.name}
                  current={each.name === list}
                  render={
                    <button
                      type="button"
                      className="w-full text-left"
                      onClick={() => setList(each.name)}
                    />
                  }
                >
                  <span className="min-w-0 flex-1 truncate">{each.name}</span>
                  <span className="text-caption text-muted-foreground tabular-nums">
                    {each.count}
                  </span>
                </SidebarLink>
              ))}
            </div>
          </SidebarPanel>
          <SidebarContent className="flex-1">
            <div className="flex min-h-0 flex-1 flex-col">
              <div className="min-h-0 flex-1">
                <Page
                  header={
                    <Header>
                      <SidebarTrigger
                        aria-label="Open lists"
                        render={<Button variant="ghost" size="icon" />}
                      >
                        <PanelLeftIcon aria-hidden />
                      </SidebarTrigger>
                      <HeaderTitle
                        subtitle={VIEWS.find((each) => each.id === view)?.label}
                        className="md:pl-3"
                      >
                        {list}
                      </HeaderTitle>
                    </Header>
                  }
                >
                  <div className="space-y-2 pt-2">
                    {Array.from({ length: 12 }, (_, at) => (
                      <div
                        key={at}
                        className="h-12 rounded-lg bg-foreground/5"
                      />
                    ))}
                  </div>
                </Page>
              </div>
              <TabBar aria-label="Views">
                <TabBarGroup>
                  {VIEWS.map((each) => (
                    <TabBarItem
                      key={each.id}
                      aria-label={each.label}
                      current={each.id === view}
                      onClick={() => setView(each.id)}
                    >
                      {each.icon}
                    </TabBarItem>
                  ))}
                </TabBarGroup>
                <TabBarItem aria-label="Settings">
                  <SettingsIcon aria-hidden />
                </TabBarItem>
              </TabBar>
            </div>
          </SidebarContent>
        </div>
      </Sidebar>
    </GestureZone>
  );
}
