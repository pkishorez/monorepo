import {
  List,
  ListCaption,
  ListCheck,
  ListChevron,
  ListDot,
  ListItem,
  ListSection,
  ListText,
  ListTitle,
  ROW_DATA,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import type { ListDivider } from '@kestack/web-platform/ui/blocks/list';
import type { StatusTone } from '@kestack/web-platform/ui/blocks/status-dot';
import { Checkbox } from '@kestack/web-platform/ui/components/checkbox';
import { BotIcon, ListTodoIcon } from 'lucide-react';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { AppColors, Panel } from '../../../shared/panel/index.ts';

/*
 * A Computer's screen in small: its instances, each a dot and two lines,
 * and its Plugins, each a glyph and one line. The box is the `screen`
 * container a StackScreen would be, so the rows run to its edges and the
 * text keeps the gutter. The arrows move between the instances.
 */

type Instance = {
  readonly name: string;
  readonly tone: StatusTone;
  readonly state: string;
};

const INSTANCES: ReadonlyArray<Instance> = [
  { name: 'default', tone: 'ready', state: 'Ready' },
  { name: 'work', tone: 'failed', state: 'Failed: Docker isn’t running' },
  { name: 'groceries', tone: 'busy', state: 'Starting' },
  { name: 'nightly', tone: 'idle', state: 'Stopped' },
];

const PLUGINS = [
  { name: 'Bot', icon: <BotIcon aria-hidden /> },
  { name: 'Todos', icon: <ListTodoIcon aria-hidden /> },
];

/** A screen-sized box: the `screen` container, with the content's gutter. */
function Screen({ children }: { readonly children: ReactNode }) {
  return (
    <Panel>
      <AppColors>
        <div className="mx-auto w-full max-w-3xl overflow-hidden rounded-xl border border-border @container/screen">
          <div className="px-4 pb-4 @3xl/screen:px-8">{children}</div>
        </div>
      </AppColors>
    </Panel>
  );
}

/** Instances and Plugins: a dot on the first of two lines, a glyph beside one. */
export function Rows() {
  const [current, setCurrent] = useState('default');
  return (
    <Screen>
      <ListSection title="Instances" className="mt-4">
        <List navigable aria-label="Instances">
          {INSTANCES.map((instance) => (
            <ListItem key={instance.name} divider="dot">
              <button
                type="button"
                {...ROW_DATA}
                aria-current={current === instance.name ? 'page' : undefined}
                onClick={() => setCurrent(instance.name)}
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
      </ListSection>
      <ListSection
        title="Plugins"
        end={<span className="text-caption text-muted-foreground">2</span>}
      >
        <List aria-label="Plugins">
          {PLUGINS.map((plugin) => (
            <ListItem key={plugin.name} divider="glyph">
              <a href="#rows" {...ROW_DATA} className={rowClass()}>
                <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-muted [&_svg]:size-5">
                  {plugin.icon}
                </span>
                <ListText>
                  <ListTitle>{plugin.name}</ListTitle>
                </ListText>
                <ListChevron />
              </a>
            </ListItem>
          ))}
        </List>
      </ListSection>
    </Screen>
  );
}

const LEADS: ReadonlyArray<{
  readonly divider: ListDivider;
  readonly lead: ReactNode;
}> = [
  { divider: 'text', lead: null },
  {
    divider: 'dot',
    lead: <ListDot tone="ready" />,
  },
  {
    divider: 'check',
    lead: (
      <ListCheck>
        <Checkbox aria-label="Done" />
      </ListCheck>
    ),
  },
  {
    divider: 'glyph',
    lead: <span className="size-9 shrink-0 rounded-lg bg-muted" />,
  },
  {
    divider: 'media',
    lead: <span className="h-12 w-24 shrink-0 rounded-md bg-muted" />,
  },
];

/** Each divider, two rows of it: the hairline starts where the text does. */
export function Dividers() {
  return (
    <Screen>
      {LEADS.map(({ divider, lead }) => (
        <ListSection key={divider} title={`divider="${divider}"`}>
          <List>
            {['First', 'Second'].map((name) => (
              <ListItem key={name} divider={divider}>
                <div className={rowClass({ press: false })}>
                  {lead}
                  <ListText>
                    <ListTitle>{name}</ListTitle>
                  </ListText>
                </div>
              </ListItem>
            ))}
          </List>
        </ListSection>
      ))}
    </Screen>
  );
}
