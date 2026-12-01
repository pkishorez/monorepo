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
  Shell,
  ShellAccount,
  ShellHeader,
  ShellLink,
  ShellSection,
} from '@kestack/web-platform/ui/blocks/shell';
import {
  Stack,
  StackBack,
  StackScreen,
} from '@kestack/web-platform/ui/blocks/stack';
import type { StackMove } from '@kestack/web-platform/ui/blocks/stack';
import { StatusDot } from '@kestack/web-platform/ui/blocks/status-dot';
import type { StatusTone } from '@kestack/web-platform/ui/blocks/status-dot';
import {
  Empty,
  EmptyDescription,
  EmptyIcon,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import { BotIcon, HouseIcon, ListTodoIcon, MonitorIcon } from 'lucide-react';
import { useState } from 'react';
import { AppColors, Panel } from '../../../shared/panel/index.ts';

/*
 * A small Connect in its frame. In a window 1024px wide or more, the
 * App sidebar stands on the left. Open a Computer: its screen is a
 * `column`, so the sidebar becomes the rail by itself, and goes back to
 * its words on Overview. Below 1024px only the Stack is drawn.
 */

type Instance = {
  readonly name: string;
  readonly tone: StatusTone;
  readonly state: string;
};

type Computer = {
  readonly name: string;
  readonly tone: StatusTone;
  readonly instances: ReadonlyArray<Instance>;
};

const COMPUTERS: ReadonlyArray<Computer> = [
  {
    name: 'ada-macbook',
    tone: 'ready',
    instances: [
      { name: 'default', tone: 'ready', state: 'Ready' },
      { name: 'groceries', tone: 'busy', state: 'Starting' },
    ],
  },
  {
    name: 'studio-mini',
    tone: 'failed',
    instances: [{ name: 'work', tone: 'failed', state: 'Failed' }],
  },
];

type Place =
  | { readonly kind: 'overview' }
  | { readonly kind: 'computer'; readonly computer: Computer }
  | { readonly kind: 'settings' };

const keyOf = (place: Place) =>
  place.kind === 'computer' ? `computer-${place.computer.name}` : place.kind;

function Screen({
  place,
  go,
}: {
  readonly place: Place;
  readonly go: (place: Place) => void;
}) {
  if (place.kind === 'computer')
    return (
      <StackScreen
        column
        start={
          <StackBack onUp={() => go({ kind: 'overview' })}>Overview</StackBack>
        }
        title={place.computer.name}
        subtitle="Online"
      >
        <List navigable aria-label="Instances" className="mt-3">
          {place.computer.instances.map((instance) => (
            <ListItem key={instance.name} divider="dot">
              <button
                type="button"
                {...ROW_DATA}
                className={rowClass({ lines: 2 })}
              >
                <ListDot tone={instance.tone} />
                <ListText>
                  <ListTitle>{instance.name}</ListTitle>
                  <ListCaption>{instance.state}</ListCaption>
                </ListText>
                <ListChevron />
              </button>
            </ListItem>
          ))}
        </List>
      </StackScreen>
    );
  if (place.kind === 'settings')
    return (
      <StackScreen title="Settings" largeTitle="Settings">
        <p className="mt-3 text-body text-muted-foreground">
          Appearance, your account, and the Computers you have signed in.
        </p>
      </StackScreen>
    );
  return (
    <StackScreen title="Overview" largeTitle="Overview">
      <List navigable aria-label="Computers" className="mt-3">
        {COMPUTERS.map((computer) => (
          <ListItem key={computer.name}>
            <button
              type="button"
              {...ROW_DATA}
              onClick={() => go({ kind: 'computer', computer })}
              className={rowClass()}
            >
              <ListText>
                <ListTitle>{computer.name}</ListTitle>
              </ListText>
              <StatusDot tone={computer.tone} />
              <ListChevron />
            </button>
          </ListItem>
        ))}
      </List>
    </StackScreen>
  );
}

/** What fills the main area beside a Computer while no instance is open. */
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

/** The App sidebar beside a Stack: words on Overview, the rail beside a column. */
export function Frame() {
  const [place, setPlace] = useState<Place>({ kind: 'overview' });
  const [move, setMove] = useState<StackMove>('none');
  const go = (next: Place) => {
    setMove('none');
    setPlace(next);
  };
  const nav = (
    <>
      <ShellHeader>Connect</ShellHeader>
      <ShellSection title="Connect">
        <ShellLink
          href="#overview"
          icon={<HouseIcon aria-hidden />}
          current={place.kind === 'overview'}
          onClick={(event) => {
            event.preventDefault();
            go({ kind: 'overview' });
          }}
        >
          Overview
        </ShellLink>
      </ShellSection>
      <ShellSection title="Computers">
        {COMPUTERS.map((computer) => (
          <ShellLink
            key={computer.name}
            href={`#${computer.name}`}
            icon={<MonitorIcon aria-hidden />}
            badge={
              computer.tone === 'failed' ? (
                <StatusDot tone="failed" />
              ) : undefined
            }
            current={
              place.kind === 'computer' && place.computer.name === computer.name
            }
            onClick={(event) => {
              event.preventDefault();
              go({ kind: 'computer', computer });
            }}
          >
            {computer.name}
          </ShellLink>
        ))}
      </ShellSection>
      <ShellSection title="Plugins">
        <ShellLink href="#bot" icon={<BotIcon aria-hidden />}>
          Bot
        </ShellLink>
        <ShellLink href="#todos" icon={<ListTodoIcon aria-hidden />}>
          Todos
        </ShellLink>
      </ShellSection>
      <ShellAccount
        href="#settings"
        initial="A"
        name="Ada Lovelace"
        current={place.kind === 'settings'}
        onClick={(event) => {
          event.preventDefault();
          go({ kind: 'settings' });
        }}
      />
    </>
  );
  return (
    <Panel>
      <AppColors>
        <div className="mx-auto w-full max-w-[390px] overflow-hidden rounded-[2rem] border border-border lg:max-w-none lg:rounded-xl">
          <Shell aria-label="Connect" nav={nav} className="h-[560px]">
            <Stack
              screen={keyOf(place)}
              move={move}
              onBack={() => go({ kind: 'overview' })}
              empty={<PickInstance />}
            >
              <Screen place={place} go={go} />
            </Stack>
          </Shell>
        </div>
      </AppColors>
      <p className="mt-3 px-1 text-caption text-muted-foreground lg:hidden">
        The sidebar shows from 1024px; below it the app is its Stack alone.
      </p>
    </Panel>
  );
}
