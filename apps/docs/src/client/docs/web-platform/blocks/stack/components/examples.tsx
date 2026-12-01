import { Freshness } from '@kestack/web-platform/ui/blocks/freshness';
import {
  List,
  ListCaption,
  ListChevron,
  ListDot,
  ListItem,
  ListText,
  ListTitle,
  ROW_DATA,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import {
  Dock,
  Stack,
  StackBack,
  StackScreen,
} from '@kestack/web-platform/ui/blocks/stack';
import type { StackMove } from '@kestack/web-platform/ui/blocks/stack';
import { StatusDot } from '@kestack/web-platform/ui/blocks/status-dot';
import type { StatusTone } from '@kestack/web-platform/ui/blocks/status-dot';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Empty,
  EmptyDescription,
  EmptyIcon,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import { MonitorIcon, PlusIcon } from 'lucide-react';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { AppColors, Panel, useClock } from '../../../shared/panel/index.ts';

/*
 * A small Connect: Computers, then one Computer, then one of its
 * instances. Below 1024px it is a phone-sized frame of stacked screens;
 * from 1024px a Computer is a `column` screen, so it stands on the left
 * with "Pick an instance" beside it, and an instance opens in the main
 * area next to it. The demo holds its own history, as a router would: a
 * list of screens and where it is in it. Back steps down and keeps the
 * screens ahead, so a swipe left can bring them back; a push drops them;
 * picking another instance beside the column replaces the top one. The
 * stack is told the top screen's key, how it got there, and the screens
 * below and ahead.
 */

type Instance = {
  readonly name: string;
  readonly plugin: string;
  readonly tone: StatusTone;
  readonly state: string;
};

type Computer = {
  readonly name: string;
  readonly tone: StatusTone;
  /** Minutes since it was last seen. */
  readonly seen: number;
  readonly instances: ReadonlyArray<Instance>;
};

/** When it was last seen, `ago` minutes back, once the page runs. */
function Seen({ ago }: { readonly ago: number }) {
  const now = useClock();
  return (
    <span>
      Seen {now === null ? '…' : <Freshness at={now - ago * 60_000} />}
    </span>
  );
}

const COMPUTERS: ReadonlyArray<Computer> = [
  {
    name: 'ada-macbook',
    tone: 'ready',
    seen: 1,
    instances: [
      { name: 'default', plugin: 'bot', tone: 'ready', state: 'Ready' },
      { name: 'groceries', plugin: 'todos', tone: 'busy', state: 'Starting' },
    ],
  },
  {
    name: 'studio-mini',
    tone: 'ready',
    seen: 2,
    instances: [
      { name: 'work', plugin: 'bot', tone: 'failed', state: 'Failed' },
    ],
  },
  {
    name: 'build-box',
    tone: 'ready',
    seen: 5,
    instances: [
      { name: 'ci', plugin: 'bot', tone: 'ready', state: 'Ready' },
      { name: 'nightly', plugin: 'todos', tone: 'idle', state: 'Stopped' },
    ],
  },
  {
    name: 'nas-home',
    tone: 'ready',
    seen: 1,
    instances: [
      { name: 'backups', plugin: 'todos', tone: 'ready', state: 'Ready' },
    ],
  },
  {
    name: 'pi-garage',
    tone: 'busy',
    seen: 2,
    instances: [
      { name: 'garden', plugin: 'bot', tone: 'busy', state: 'Starting' },
    ],
  },
  {
    name: 'render-node',
    tone: 'ready',
    seen: 4,
    instances: [
      { name: 'frames', plugin: 'bot', tone: 'failed', state: 'Failed' },
    ],
  },
  {
    name: 'work-laptop',
    tone: 'ready',
    seen: 1,
    instances: [{ name: 'work', plugin: 'bot', tone: 'ready', state: 'Ready' }],
  },
  {
    name: 'media-server',
    tone: 'ready',
    seen: 2,
    instances: [
      { name: 'films', plugin: 'todos', tone: 'ready', state: 'Ready' },
    ],
  },
  {
    name: 'test-rig',
    tone: 'failed',
    seen: 12,
    instances: [
      { name: 'e2e', plugin: 'bot', tone: 'failed', state: 'Failed' },
    ],
  },
  {
    name: 'mini-office',
    tone: 'ready',
    seen: 3,
    instances: [{ name: 'desk', plugin: 'bot', tone: 'ready', state: 'Ready' }],
  },
  { name: 'old-laptop', tone: 'idle', seen: 3000, instances: [] },
];

type Screen =
  | { readonly kind: 'home' }
  | { readonly kind: 'computer'; readonly computer: Computer }
  | {
      readonly kind: 'instance';
      readonly computer: Computer;
      readonly instance: Instance;
    };

type Entry = { readonly key: string; readonly screen: Screen };

let made = 0;
const entry = (screen: Screen): Entry => ({ key: `screen-${made++}`, screen });

/** A row that pushes a screen, or marks where the screen beside it is. */
function Row({
  onPress,
  current = false,
  lines = 1,
  children,
}: {
  readonly onPress: () => void;
  readonly current?: boolean;
  readonly lines?: 1 | 2;
  readonly children: ReactNode;
}) {
  return (
    <ListItem divider={lines === 2 ? 'dot' : 'text'}>
      <button
        type="button"
        {...ROW_DATA}
        aria-current={current ? 'page' : undefined}
        onClick={onPress}
        className={rowClass({ lines })}
      >
        {children}
        <ListChevron />
      </button>
    </ListItem>
  );
}

function Draw({
  screen,
  push,
  open,
}: {
  readonly screen: Screen;
  readonly push: (screen: Screen) => void;
  /** The instance open beside this screen, when it stands as the column. */
  readonly open?: string | undefined;
}) {
  if (screen.kind === 'home')
    return (
      <StackScreen
        start={<span className="pl-3 text-bar">Connect</span>}
        title="Computers"
        largeTitle="Computers"
      >
        <List navigable aria-label="Computers" className="mt-3">
          {COMPUTERS.map((computer) => (
            <Row
              key={computer.name}
              onPress={() => push({ kind: 'computer', computer })}
            >
              <ListText>
                <ListTitle>{computer.name}</ListTitle>
              </ListText>
              <span className="flex shrink-0 items-center gap-2 text-caption text-muted-foreground">
                <StatusDot tone={computer.tone} />
                {computer.tone === 'idle' ? (
                  <Seen ago={computer.seen} />
                ) : (
                  'Online'
                )}
              </span>
            </Row>
          ))}
        </List>
        <p className="mt-6 text-caption text-muted-foreground">
          Scroll down, open a Computer, then come back: the list is where you
          left it, and so is the copy of it drawn under the next screen.
        </p>
      </StackScreen>
    );

  if (screen.kind === 'computer') {
    const { computer } = screen;
    const offline = computer.tone === 'idle';
    return (
      <StackScreen
        column
        start={<StackBack>Computers</StackBack>}
        title={computer.name}
        subtitle={offline ? 'Offline' : 'Online'}
        dock={
          <Dock
            shortcut="n"
            reason={offline ? 'It can’t start one while offline.' : undefined}
          >
            <Button disabled={offline}>
              <PlusIcon aria-hidden />
              Add instance
            </Button>
          </Dock>
        }
      >
        {computer.instances.length === 0 ? (
          <p className="pt-6 text-center text-body text-muted-foreground">
            No instances on this Computer.
          </p>
        ) : (
          <List navigable aria-label="Instances" className="mt-3">
            {computer.instances.map((instance) => (
              <Row
                key={instance.name}
                lines={2}
                current={open === instance.name}
                onPress={() => push({ kind: 'instance', computer, instance })}
              >
                <ListDot tone={instance.tone} />
                <ListText>
                  <ListTitle>{instance.name}</ListTitle>
                  <ListCaption>
                    {instance.plugin} · {instance.state}
                  </ListCaption>
                </ListText>
              </Row>
            ))}
          </List>
        )}
      </StackScreen>
    );
  }

  const { computer, instance } = screen;
  return (
    <StackScreen
      start={<StackBack>{computer.name}</StackBack>}
      title={instance.name}
      subtitle={instance.plugin}
    >
      <div className="mt-3 flex items-center gap-3 rounded-xl border border-border p-4">
        <StatusDot tone={instance.tone} size="large" />
        <span className="text-label">{instance.state}</span>
      </div>
      <p className="mt-4 text-body text-muted-foreground">
        The last screen. On a phone, go back with the button, or swipe right
        from anywhere on it; from 1024px, pick another instance beside it.
      </p>
    </StackScreen>
  );
}

/** What fills the main area beside a Computer, from 1024px, while no instance is open. */
function PickInstance() {
  return (
    <Empty className="flex-1">
      <EmptyIcon>
        <MonitorIcon aria-hidden />
      </EmptyIcon>
      <EmptyTitle>Pick an instance</EmptyTitle>
      <EmptyDescription>Its status, log and data show here.</EmptyDescription>
    </Empty>
  );
}

/** Three screens deep: a phone-sized frame, or from 1024px a column and the main area. */
export function Screens() {
  const [history, setHistory] = useState<{
    readonly entries: ReadonlyArray<Entry>;
    readonly at: number;
  }>(() => ({ entries: [entry({ kind: 'home' })], at: 0 }));
  const [move, setMove] = useState<StackMove>('none');
  const { entries, at } = history;
  const top = entries[at]!;
  const under = entries[at - 1];
  const next = entries[at + 1];
  const push = (screen: Screen) => {
    // Another instance picked beside the column replaces the one open.
    if (screen.kind === 'instance' && top.screen.kind === 'instance') {
      setMove('none');
      setHistory((now) => ({
        entries: [...now.entries.slice(0, now.at), entry(screen)],
        at: now.at,
      }));
      return;
    }
    setMove('push');
    setHistory((now) => ({
      entries: [...now.entries.slice(0, now.at + 1), entry(screen)],
      at: now.at + 1,
    }));
  };
  const back = () => {
    setMove('back');
    setHistory((now) => ({ ...now, at: Math.max(now.at - 1, 0) }));
  };
  const forward = () => {
    setMove('push');
    setHistory((now) => ({
      ...now,
      at: Math.min(now.at + 1, now.entries.length - 1),
    }));
  };
  return (
    <Panel>
      <AppColors>
        <div className="mx-auto w-full max-w-[390px] overflow-hidden rounded-[2rem] border border-border lg:max-w-none lg:rounded-xl">
          <Stack
            screen={top.key}
            move={move}
            below={
              under && (
                <Draw
                  screen={under.screen}
                  push={push}
                  open={
                    top.screen.kind === 'instance'
                      ? top.screen.instance.name
                      : undefined
                  }
                />
              )
            }
            onBack={back}
            ahead={next && <Draw screen={next.screen} push={() => {}} />}
            onForward={forward}
            empty={<PickInstance />}
            className="h-[600px]"
          >
            <Draw screen={top.screen} push={push} />
          </Stack>
        </div>
      </AppColors>
    </Panel>
  );
}
