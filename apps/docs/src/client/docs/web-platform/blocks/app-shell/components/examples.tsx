import {
  AppShell,
  Dock,
  Nested,
  NestedGroup,
  NestedItem,
  NestedNote,
  Page,
} from '@kestack/web-platform/ui/blocks/app-shell';
import type { AppShellEntry } from '@kestack/web-platform/ui/blocks/app-shell';
import { StatusDot } from '@kestack/web-platform/ui/blocks/status-dot';
import type { StatusTone } from '@kestack/web-platform/ui/blocks/status-dot';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Empty,
  EmptyDescription,
  EmptyIcon,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import {
  Menu,
  MenuContent,
  MenuGroup,
  MenuGroupLabel,
  MenuItem,
  MenuSeparator,
  MenuTrigger,
} from '@kestack/web-platform/ui/components/menu';
import { GestureZone } from '@kestack/use-gesture';
import {
  HouseIcon,
  ListTodoIcon,
  LogOutIcon,
  MessageSquareIcon,
  SettingsIcon,
  SquarePenIcon,
  UserPlusIcon,
  VideoIcon,
} from 'lucide-react';
import type { MouseEvent, ReactNode } from 'react';
import { useState } from 'react';
import { AppColors, Panel } from '../../../shared/panel/index.ts';

/*
 * A small Connect in the App Shell. Home lists the Computers in its
 * nested panel, Bot its chats; each entry's first page is its own
 * placeholder. Below 768px the rail and the panel are a drawer under the
 * page: swipe right on the demo, or press the sidebar button.
 *
 * The demo sits in a trapped Gesture Zone, so its swipes are its own,
 * never the docs' menu's. A tick of fake loading shows the nested panel's
 * skeleton the first time Bot opens.
 */

type Place =
  | { readonly entry: 'home'; readonly computer: string | null }
  | { readonly entry: 'bot'; readonly chat: string | null }
  | { readonly entry: 'settings' };

const COMPUTERS: ReadonlyArray<{
  readonly name: string;
  readonly tone: StatusTone;
  readonly instances: ReadonlyArray<string>;
}> = [
  {
    name: 'ada-macbook',
    tone: 'ready',
    instances: ['todos/default', 'bot/default'],
  },
  { name: 'studio-mini', tone: 'idle', instances: ['bot/work'] },
];

const CHATS = ['Release notes', 'Flaky test in sync', 'Trip to Lisbon'];

const go = (to: () => void) => (
  <a
    href="#"
    onClick={(event: MouseEvent) => {
      event.preventDefault();
      to();
    }}
  />
);

function Placeholder({
  icon,
  title,
  children,
}: {
  readonly icon: ReactNode;
  readonly title: string;
  readonly children: ReactNode;
}) {
  return (
    <Empty className="pt-16">
      <EmptyIcon>{icon}</EmptyIcon>
      <EmptyTitle>{title}</EmptyTitle>
      <EmptyDescription>{children}</EmptyDescription>
    </Empty>
  );
}

export function Shell() {
  const [place, setPlace] = useState<Place>({ entry: 'home', computer: null });
  const [chatsLoaded, setChatsLoaded] = useState(false);
  const openBot = () => {
    setPlace({ entry: 'bot', chat: null });
    if (!chatsLoaded) setTimeout(() => setChatsLoaded(true), 700);
  };

  const entries: ReadonlyArray<AppShellEntry> = [
    {
      id: 'home',
      label: 'Home',
      icon: <HouseIcon aria-hidden />,
      link: go(() => setPlace({ entry: 'home', computer: null })),
      nested: () => (
        <Nested title="Computers">
          {COMPUTERS.map((computer) => (
            <NestedGroup
              key={computer.name}
              title={
                <>
                  <StatusDot tone={computer.tone} />
                  <span className="truncate">{computer.name}</span>
                </>
              }
              link={go(() =>
                setPlace({ entry: 'home', computer: computer.name }),
              )}
              current={
                place.entry === 'home' && place.computer === computer.name
              }
            >
              {computer.instances.map((instance) => (
                <NestedItem
                  key={instance}
                  link={go(() =>
                    setPlace({ entry: 'home', computer: computer.name }),
                  )}
                  start={<StatusDot tone={computer.tone} />}
                >
                  {instance}
                </NestedItem>
              ))}
            </NestedGroup>
          ))}
        </Nested>
      ),
    },
    {
      id: 'bot',
      label: 'Bot',
      icon: <MessageSquareIcon aria-hidden />,
      link: go(openBot),
      badge: <StatusDot tone="busy" />,
      nested: () => (
        <Nested
          title="Chats"
          loading={!chatsLoaded}
          end={
            <Button variant="ghost" size="icon" aria-label="New chat">
              <SquarePenIcon aria-hidden />
            </Button>
          }
        >
          {CHATS.map((chat) => (
            <NestedItem
              key={chat}
              link={go(() => setPlace({ entry: 'bot', chat }))}
              current={place.entry === 'bot' && place.chat === chat}
              end="2h"
            >
              {chat}
            </NestedItem>
          ))}
        </Nested>
      ),
    },
    {
      id: 'settings',
      label: 'Settings',
      icon: <SettingsIcon aria-hidden />,
      link: go(() => setPlace({ entry: 'settings' })),
      end: true,
      nested: () => (
        <Nested title="Settings">
          <NestedItem link={go(() => setPlace({ entry: 'settings' }))} current>
            Appearance
          </NestedItem>
        </Nested>
      ),
    },
  ];

  return (
    <Panel>
      <AppColors>
        <GestureZone trapped>
          <div className="mx-auto w-full max-w-[390px] overflow-hidden rounded-[2rem] border border-border [transform:translateZ(0)] md:max-w-none md:rounded-xl">
            <AppShell
              aria-label="Connect"
              entries={entries}
              current={place.entry}
              className="h-[560px]"
            >
              <Shown place={place} />
            </AppShell>
          </div>
        </GestureZone>
      </AppColors>
    </Panel>
  );
}

function Shown({ place }: { readonly place: Place }) {
  if (place.entry === 'bot')
    return place.chat === null ? (
      <Page key="bot" title="Bot">
        <Placeholder
          icon={<MessageSquareIcon aria-hidden />}
          title="Pick a chat"
        >
          Or start a new one.
        </Placeholder>
      </Page>
    ) : (
      <Page
        key={place.chat}
        title={place.chat}
        subtitle="ada-macbook"
        dock={
          <Dock>
            <Button>Reply</Button>
          </Dock>
        }
      >
        <p className="pt-3 text-body">
          The thread of “{place.chat}” shows here.
        </p>
      </Page>
    );
  if (place.entry === 'settings')
    return (
      <Page key="settings" title="Appearance">
        <p className="pt-3 text-body text-muted-foreground">
          Light or dark, for this device.
        </p>
      </Page>
    );
  return place.computer === null ? (
    <Page key="home" title="Home">
      <Placeholder icon={<HouseIcon aria-hidden />} title="Welcome to Connect">
        Pick a Computer or a Plugin in the sidebar.
      </Placeholder>
    </Page>
  ) : (
    <Page key={place.computer} title={place.computer} subtitle="Online">
      <p className="pt-3 text-body text-muted-foreground">
        Its Instances and how they run.
      </p>
    </Page>
  );
}

/*
 * The rail on its own: Todos and Bot in use, Video in use nowhere yet and
 * so dimmed, Settings at the end, and an avatar at the foot that opens an
 * Account menu beside it. A plain menu stands in for the Account
 * Switcher's, which needs a signed-in app.
 */

type Spot = 'todos' | 'bot' | 'video' | 'settings';

const SPOTS: Record<
  Spot,
  { readonly label: string; readonly icon: ReactNode; readonly note: string }
> = {
  todos: {
    label: 'Todos',
    icon: <ListTodoIcon aria-hidden />,
    note: 'Your lists show here.',
  },
  bot: {
    label: 'Bot',
    icon: <MessageSquareIcon aria-hidden />,
    note: 'Your chats show here.',
  },
  video: {
    label: 'Video',
    icon: <VideoIcon aria-hidden />,
    note: 'No Computer runs Video yet. Add it to one to start.',
  },
  settings: {
    label: 'Settings',
    icon: <SettingsIcon aria-hidden />,
    note: 'Light or dark, for this device.',
  },
};

function AccountFoot() {
  return (
    <Menu>
      <MenuTrigger
        aria-label="Accounts. Signed in as ada@example.com"
        className="grid size-11 shrink-0 place-items-center rounded-full outline-none focus-visible:outline-2 focus-visible:outline-ring"
      >
        <span
          aria-hidden
          className="grid size-8 place-items-center rounded-full bg-muted text-sm font-medium"
        >
          A
        </span>
      </MenuTrigger>
      <MenuContent side="right" align="end" sideOffset={6} className="w-60">
        <MenuGroup>
          <MenuGroupLabel>ada@example.com</MenuGroupLabel>
          <MenuItem value="add">
            <UserPlusIcon aria-hidden />
            Add another account
          </MenuItem>
        </MenuGroup>
        <MenuSeparator />
        <MenuItem value="sign-out">
          <LogOutIcon aria-hidden />
          Sign out
        </MenuItem>
      </MenuContent>
    </Menu>
  );
}

export function RailFoot() {
  const [spot, setSpot] = useState<Spot>('todos');
  const entries: ReadonlyArray<AppShellEntry> = (
    Object.keys(SPOTS) as ReadonlyArray<Spot>
  ).map((id) => ({
    id,
    label: SPOTS[id].label,
    icon: SPOTS[id].icon,
    link: go(() => setSpot(id)),
    dimmed: id === 'video',
    end: id === 'settings',
    nested: () => (
      <Nested title={SPOTS[id].label}>
        <NestedNote>{SPOTS[id].note}</NestedNote>
      </Nested>
    ),
  }));

  return (
    <Panel>
      <AppColors>
        <GestureZone trapped>
          <div className="mx-auto w-full max-w-[390px] overflow-hidden rounded-[2rem] border border-border [transform:translateZ(0)] md:max-w-none md:rounded-xl">
            <AppShell
              aria-label="Connect"
              entries={entries}
              current={spot}
              foot={<AccountFoot />}
              className="h-[420px]"
            >
              <Page key={spot} title={SPOTS[spot].label}>
                <Placeholder icon={SPOTS[spot].icon} title={SPOTS[spot].label}>
                  {SPOTS[spot].note}
                </Placeholder>
              </Page>
            </AppShell>
          </div>
        </GestureZone>
      </AppColors>
    </Panel>
  );
}
