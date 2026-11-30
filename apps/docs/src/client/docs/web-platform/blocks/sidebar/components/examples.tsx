import {
  Sidebar,
  SidebarClose,
  SidebarGroup,
  SidebarLink,
  SidebarPanel,
  SidebarSection,
  SidebarTrigger,
} from '@kestack/web-platform/ui/blocks/sidebar';
import { MessageSquareIcon, PanelLeftIcon, XIcon } from 'lucide-react';
import { useState } from 'react';
import { Panel } from '../../../shared/panel/index.ts';

/*
 * A chat app's list of chats: a column beside the chat from 768px, and
 * below it a drawer the panel button opens. Picking a chat marks it with
 * the bar, which slides to it, and shuts the drawer. Its swipe is off
 * here, as the docs' own menu already takes a swipe right on this page.
 */

const COMPUTERS = [
  {
    name: 'ada-macbook',
    path: 'ada-macbook/bot/default',
    chats: ['Release notes', 'Flaky test in sync', 'Trip to Lisbon'],
  },
  {
    name: 'studio-mini',
    path: 'studio-mini/bot/work',
    chats: ['Invoice for March', 'Rename the repo'],
  },
];

export function Chats() {
  const [current, setCurrent] = useState('Release notes');
  return (
    <Panel>
      <Sidebar swipe={false}>
        <div className="flex min-h-80 overflow-hidden rounded-xl border border-border">
          <SidebarPanel
            aria-label="Chats"
            className="md:w-68 md:shrink-0 md:border-r md:border-border"
          >
            <div className="flex h-12 shrink-0 items-center justify-between gap-2 px-4">
              <span className="text-label">Chats</span>
              <SidebarClose
                data-autofocus
                aria-label="Close chats"
                className="grid size-11 place-items-center rounded-md text-muted-foreground md:hidden"
              >
                <XIcon className="size-4" />
              </SidebarClose>
            </div>
            <div
              data-sidebar-scroll
              className="min-h-0 flex-1 space-y-6 overflow-y-auto overscroll-contain px-2 pb-4"
            >
              {COMPUTERS.map((computer) => (
                <SidebarSection
                  key={computer.name}
                  title={computer.name}
                  path={computer.path}
                >
                  <SidebarGroup>
                    {computer.chats.map((chat) => (
                      <SidebarLink
                        key={chat}
                        current={chat === current}
                        render={
                          <SidebarClose
                            className="w-full text-left"
                            onClick={() => setCurrent(chat)}
                          />
                        }
                      >
                        <span className="min-w-0 flex-1 truncate">{chat}</span>
                      </SidebarLink>
                    ))}
                  </SidebarGroup>
                </SidebarSection>
              ))}
            </div>
          </SidebarPanel>
          <div className="flex min-w-0 flex-1 flex-col">
            <div className="flex h-12 items-center gap-2 border-b border-border px-2">
              <SidebarTrigger
                aria-label="Chats"
                className="grid size-11 place-items-center rounded-md text-muted-foreground"
              >
                <PanelLeftIcon className="size-4" />
              </SidebarTrigger>
              <span className="truncate px-2 text-label">{current}</span>
            </div>
            <div className="grid flex-1 place-items-center p-6 text-caption text-muted-foreground">
              <MessageSquareIcon className="size-5" />
            </div>
          </div>
        </div>
      </Sidebar>
    </Panel>
  );
}
