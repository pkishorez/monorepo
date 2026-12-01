import { Freshness } from '@kestack/web-platform/ui/blocks/freshness';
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
import { ChevronRightIcon, PlusIcon } from 'lucide-react';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { AppColors, Panel, useClock } from '../../../shared/panel/index.ts';

/*
 * A small Connect in a phone-sized frame: Computers, then one Computer,
 * then one of its instances. The demo holds its own history, as a router
 * would: a list of screens and where it is in it. Back steps down and
 * keeps the screens ahead, so a swipe left can bring them back; a push
 * drops them. The stack is told the top screen's key, how it got there,
 * and the screens below and ahead.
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

/** A row that pushes a screen. */
function Row({
  onPress,
  children,
}: {
  readonly onPress: () => void;
  readonly children: ReactNode;
}) {
  return (
    <li>
      <button
        type="button"
        onClick={onPress}
        className="flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left active:bg-accent pointer-fine:hover:bg-accent"
      >
        {children}
        <ChevronRightIcon
          aria-hidden
          className="size-4 shrink-0 text-muted-foreground"
        />
      </button>
    </li>
  );
}

const LIST =
  'divide-y divide-border overflow-hidden rounded-xl border border-border';

function Draw({
  screen,
  push,
}: {
  readonly screen: Screen;
  readonly push: (screen: Screen) => void;
}) {
  if (screen.kind === 'home')
    return (
      <StackScreen
        start={<span className="pl-3 text-label">Connect</span>}
        title="Computers"
        largeTitle="Computers"
      >
        <ul className={`${LIST} mt-3`}>
          {COMPUTERS.map((computer) => (
            <Row
              key={computer.name}
              onPress={() => push({ kind: 'computer', computer })}
            >
              <span className="min-w-0 flex-1 truncate text-label">
                {computer.name}
              </span>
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
        </ul>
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
        start={<StackBack>Computers</StackBack>}
        title={computer.name}
        subtitle={offline ? 'Offline' : 'Online'}
        dock={
          <Dock
            reason={offline ? 'It can’t start one while offline.' : undefined}
          >
            <Button disabled={offline} className="w-full">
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
          <ul className={`${LIST} mt-3`}>
            {computer.instances.map((instance) => (
              <Row
                key={instance.name}
                onPress={() => push({ kind: 'instance', computer, instance })}
              >
                <span className="flex min-w-0 flex-1 flex-col">
                  <span className="truncate text-label">{instance.name}</span>
                  <span className="text-caption text-muted-foreground">
                    {instance.plugin}
                  </span>
                </span>
                <span className="flex shrink-0 items-center gap-2 text-caption text-muted-foreground">
                  <StatusDot tone={instance.tone} />
                  {instance.state}
                </span>
              </Row>
            ))}
          </ul>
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
        The last screen. Go back with the button, or swipe right from anywhere
        on it.
      </p>
    </StackScreen>
  );
}

/** Three screens deep, in a phone-sized frame. */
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
        <div className="mx-auto w-full max-w-[390px] overflow-hidden rounded-[2rem] border border-border">
          <Stack
            screen={top.key}
            move={move}
            below={under && <Draw screen={under.screen} push={() => {}} />}
            onBack={back}
            ahead={next && <Draw screen={next.screen} push={() => {}} />}
            onForward={forward}
            className="h-[600px]"
          >
            <Draw screen={top.screen} push={push} />
          </Stack>
        </div>
      </AppColors>
    </Panel>
  );
}
