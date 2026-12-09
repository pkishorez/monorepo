import {
  Sidebar,
  SidebarClose,
  SidebarContent,
  type SidebarEffect,
  SidebarGroup,
  SidebarHeader,
  SidebarLink,
  SidebarPanel,
  SidebarSection,
  SidebarTrigger,
} from '@kestack/web-platform/ui/blocks/sidebar';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@kestack/web-platform/ui/components/segmented-control';
import { MessageSquareIcon, PanelLeftIcon, XIcon } from 'lucide-react';
import { GestureZone } from '@kestack/use-gesture';
import { useState } from 'react';
import { Panel } from '../../../shared/panel/index.ts';

/*
 * A chat app's list of chats: a column beside the chat from 768px, and
 * below it a drawer that a swipe right pulls out and a swipe left puts
 * back, or the panel button opens. Picking a chat marks it with the bar,
 * which slides to it, and shuts the drawer.
 *
 * The demo sits in a trapped Gesture Zone, so a swipe that starts in it
 * is the demo's alone, never the docs' own menu's, which takes a swipe right
 * everywhere else on the page. Its transform makes it the box the drawer
 * and its dim are fixed in, so they open inside it rather than over the
 * whole page.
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
      <GestureZone trapped>
        <Sidebar>
          <div className="flex min-h-80 transform-gpu overflow-hidden rounded-xl border border-border">
            <SidebarPanel
              aria-label="Chats"
              className="md:w-68 md:shrink-0 md:border-r md:border-border"
            >
              <SidebarHeader
                end={
                  <SidebarClose
                    data-autofocus
                    aria-label="Close chats"
                    className="md:hidden"
                    render={<Button variant="ghost" size="icon" />}
                  >
                    <XIcon aria-hidden />
                  </SidebarClose>
                }
              >
                Chats
              </SidebarHeader>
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
                          <span className="min-w-0 flex-1 truncate">
                            {chat}
                          </span>
                        </SidebarLink>
                      ))}
                    </SidebarGroup>
                  </SidebarSection>
                ))}
              </div>
            </SidebarPanel>
            <div className="flex min-w-0 flex-1 flex-col">
              <div className="flex h-13 items-center gap-1 border-b border-border px-1">
                <SidebarTrigger
                  aria-label="Chats"
                  render={<Button variant="ghost" size="icon" />}
                >
                  <PanelLeftIcon aria-hidden />
                </SidebarTrigger>
                <span className="truncate px-3 text-bar">{current}</span>
              </div>
              <div className="grid flex-1 place-items-center p-6 text-caption text-muted-foreground">
                <MessageSquareIcon className="size-5" />
              </div>
            </div>
          </div>
        </Sidebar>
      </GestureZone>
    </Panel>
  );
}

const EFFECTS: ReadonlyArray<SidebarEffect> = [
  'overlay',
  'push',
  'reveal',
  'scale',
  'door',
];

/*
 * Each way the drawer can come into view, on a phone-sized screen that
 * is a drawer at every width. The drawer and its page are drawn again
 * when the effect changes, so each starts shut.
 */
export function Effects() {
  const [effect, setEffect] = useState<SidebarEffect>('reveal');
  return (
    <Panel>
      <div className="flex flex-col items-center gap-4">
        <SegmentedControl
          aria-label="Effect"
          value={effect}
          onValueChange={(next) => setEffect(next as SidebarEffect)}
        >
          {EFFECTS.map((each) => (
            <SegmentedControlItem key={each} value={each}>
              {each}
            </SegmentedControlItem>
          ))}
        </SegmentedControl>
        <GestureZone trapped>
          <Sidebar key={effect} breakpoint="none" effect={effect} width={280}>
            <div className="relative flex h-140 w-90 max-w-full transform-gpu overflow-hidden rounded-3xl border border-border bg-muted">
              <SidebarPanel aria-label="Menu" className="bg-muted">
                <SidebarHeader>Menu</SidebarHeader>
                <div className="space-y-1 px-2">
                  {['Inbox', 'Today', 'Upcoming', 'Done'].map((each, at) => (
                    <SidebarLink
                      key={each}
                      current={at === 0}
                      render={<SidebarClose className="w-full text-left" />}
                    >
                      {each}
                    </SidebarLink>
                  ))}
                </div>
              </SidebarPanel>
              <SidebarContent className="flex-1">
                <div className="flex h-13 items-center gap-1 border-b border-border px-1">
                  <SidebarTrigger
                    aria-label="Menu"
                    render={<Button variant="ghost" size="icon" />}
                  >
                    <PanelLeftIcon aria-hidden />
                  </SidebarTrigger>
                  <span className="truncate px-3 text-bar">Inbox</span>
                </div>
                <div className="space-y-3 p-4">
                  {Array.from({ length: 6 }, (_, at) => (
                    <div key={at} className="h-14 rounded-xl bg-foreground/5" />
                  ))}
                </div>
              </SidebarContent>
            </div>
          </Sidebar>
        </GestureZone>
      </div>
    </Panel>
  );
}
