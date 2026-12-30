import type { ReactNode } from 'react';
import { PanelLeftIcon, Trash2Icon } from 'lucide-react';
import { View } from '@kestack/kabuki/react';
import { Header, HeaderTitle } from '@kestack/web-platform/ui/blocks/header';
import { List, ListItem } from '@kestack/web-platform/ui/blocks/list';
import { Page } from '@kestack/web-platform/ui/blocks/page';
import { SidebarTrigger } from '@kestack/web-platform/ui/blocks/sidebar';
import { SwipeRow } from '@kestack/web-platform/ui/blocks/swipe-row';
import {
  Trail,
  TrailBack,
  TrailNext,
  TrailScreen,
} from '@kestack/web-platform/ui/blocks/trail';
import { Button } from '@kestack/web-platform/ui/components/button';
import { CheckboxRow } from '@kestack/web-platform/ui/components/checkbox';
import { ContextMenu } from '@kestack/web-platform/ui/components/context-menu';
import {
  Drawer,
  DrawerActions,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
  DrawerTrigger,
} from '@kestack/web-platform/ui/components/drawer';
import { MenuItem } from '@kestack/web-platform/ui/components/menu';
import {
  Tabs,
  TabsList,
  TabsPanel,
  TabsPanels,
  TabsTab,
} from '@kestack/web-platform/ui/components/tabs';
import { Pages } from '../../pages/index.ts';
import { LetGo } from './let-go/index.ts';
import { Card, Hint, Screen, Section } from './shared/index.ts';

const WAYS = [
  ['Right', 'Back. On a first screen, the sidebar. On a row, done.'],
  [
    'Left',
    'Forward: the next tab, or the screen just closed. On a row, remove.',
  ],
  ['Down', 'Away: closes a drawer or a photo. At the top of a list, refresh.'],
  ['Hold', 'More: the menu of the thing under the finger.'],
] as const;

const FELT = [
  ['Letting go will act', 'Light, at that point'],
  ['The sidebar opens or shuts', 'Light'],
  ['A sidebar entry, or a tab', 'Light, once'],
  ['A drawer or a menu opens', 'Firm'],
  ['Swiping between tabs, scrolling', 'Nothing'],
] as const;

const USES = [
  ['Go to another place', 'Sidebar'],
  ['Open one thing', 'New screen'],
  ['See the same thing another way', 'Tabs'],
  ['Answer by tapping', 'Drawer'],
  ['Type something', 'Dialog'],
  ['Act on one thing', 'Menu'],
  ['Do what can be undone', 'Do it, offer Undo'],
] as const;

function Facts({
  facts,
  stacked = false,
}: {
  readonly facts: ReadonlyArray<readonly [string, string]>;
  readonly stacked?: boolean;
}) {
  return (
    <Card className="p-0 sm:p-0">
      <dl className="divide-y divide-border">
        {facts.map(([term, meaning]) => (
          <div
            key={term}
            className={
              stacked
                ? 'flex gap-4 px-4 py-3'
                : 'flex items-baseline justify-between gap-4 px-4 py-3'
            }
          >
            <dt
              className={
                stacked
                  ? 'w-12 shrink-0 text-control font-medium'
                  : 'text-control'
              }
            >
              {term}
            </dt>
            <dd
              className={
                stacked
                  ? 'text-control text-pretty text-muted-foreground'
                  : 'shrink-0 text-right text-label text-muted-foreground'
              }
            >
              {meaning}
            </dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

function Try({
  children,
  hint,
}: {
  readonly children: ReactNode;
  readonly hint: ReactNode;
}) {
  return (
    <Card className="space-y-4">
      {children}
      <Hint>{hint}</Hint>
    </Card>
  );
}

function Asking() {
  return (
    <Drawer>
      <DrawerTrigger render={<Button variant="secondary" />}>
        Open a drawer
      </DrawerTrigger>
      <DrawerContent>
        <DrawerTitle>Clear the list?</DrawerTitle>
        <DrawerDescription>
          Swipe down, press outside or press ×: each one closes it.
        </DrawerDescription>
        <DrawerActions>
          <DrawerClose render={<Button variant="secondary" />}>
            Keep
          </DrawerClose>
          <DrawerClose render={<Button />}>Clear</DrawerClose>
        </DrawerActions>
      </DrawerContent>
    </Drawer>
  );
}

function Views() {
  return (
    <Tabs defaultValue="day">
      <TabsList aria-label="When">
        <TabsTab value="day">Day</TabsTab>
        <TabsTab value="week">Week</TabsTab>
        <TabsTab value="month">Month</TabsTab>
      </TabsList>
      <TabsPanels>
        {['day', 'week', 'month'].map((value) => (
          <TabsPanel key={value} value={value}>
            <p className="flex h-24 items-center justify-center text-control text-muted-foreground">
              This {value}
            </p>
          </TabsPanel>
        ))}
      </TabsPanels>
    </Tabs>
  );
}

function Item({
  name,
  done,
  onMark,
  onRemove,
}: {
  readonly name: string;
  readonly done: boolean;
  readonly onMark: (done: boolean) => void;
  readonly onRemove: () => void;
}) {
  return (
    <SwipeRow className="rounded-none" onSwipe={onRemove}>
      <SwipeRow
        className="rounded-none"
        direction="right"
        tone="quiet"
        returns
        label={done ? 'Not done' : 'Done'}
        onSwipe={() => onMark(!done)}
      >
        <ContextMenu
          label={name}
          className="flex items-center pr-2"
          items={
            <MenuItem destructive onClick={onRemove}>
              <Trash2Icon aria-hidden /> Delete
            </MenuItem>
          }
        >
          <CheckboxRow
            className="min-h-row min-w-0 flex-1 px-(--gutter)"
            title={
              <span
                className={done ? 'text-muted-foreground line-through' : ''}
              >
                {name}
              </span>
            }
            checked={done}
            onCheckedChange={(checked) => onMark(checked === true)}
          />
          <Button
            variant="ghost"
            size="icon"
            className="text-muted-foreground pointer-coarse:not-focus-visible:sr-only"
            aria-label={`Delete ${name}`}
            onClick={onRemove}
          >
            <Trash2Icon aria-hidden />
          </Button>
        </ContextMenu>
      </SwipeRow>
    </SwipeRow>
  );
}

export const GesturesView = View.make(
  Pages.GesturesLive,
  ({ root, model, send }) => (
    <div {...root} className="flex h-full min-h-0 flex-1">
      <Trail align="center">
        <TrailScreen name="Gestures">
          <Screen
            title="Gestures"
            subtitle="What each swipe does, and when it acts. Swipes need a finger; every one also has a button."
          >
            <div className="space-y-10">
              <Section title="When letting go acts">
                <LetGo />
                <Hint>
                  Every swipe in the app acts at the same point: 40% of the way,
                  or a quick flick. You feel one light tap there. Turn back, and
                  nothing happens.
                </Hint>
              </Section>
              <Section title="Each way means one thing">
                <Facts facts={WAYS} stacked />
              </Section>
              <Section title="Sidebar">
                <Try hint="Swipe right anywhere on this page, or press the button. Swipe left to shut it. One light tap each way, and one for the entry you press. On a wide window it is always there.">
                  <SidebarTrigger
                    className="md:hidden"
                    render={<Button variant="secondary" />}
                  >
                    <PanelLeftIcon aria-hidden /> Open the sidebar
                  </SidebarTrigger>
                </Try>
              </Section>
              <Section title="Going back, and swiping rows">
                <Try hint="Swipe a row right for done, left to delete. Swipe right from the left edge, or below the rows, to go back: the edge always goes back, even over a row. Then swipe left, and the list returns.">
                  <Button
                    variant="secondary"
                    onClick={() => send({ _tag: 'ListToggled', isOpen: true })}
                  >
                    Open a list
                  </Button>
                </Try>
              </Section>
              <Section title="Drawer">
                <Try hint="One question, answered by tapping. It is as tall as what it holds, never half open, and never opens another drawer. Anything longer is a new screen.">
                  <Asking />
                </Try>
              </Section>
              <Section title="Tabs">
                <Try hint="Swipe between them: nothing is felt, as you see it move. Press one, and it is one light tap.">
                  <Views />
                </Try>
              </Section>
              <Section title="What you feel">
                <Facts facts={FELT} />
              </Section>
              <Section title="Which one to use">
                <Facts facts={USES} />
              </Section>
            </div>
          </Screen>
        </TrailScreen>
        <TrailNext
          open={model.isListOpen}
          onOpenChange={(isOpen) => send({ _tag: 'ListToggled', isOpen })}
        >
          <Trail>
            <TrailScreen name="List">
              <Page
                header={
                  <Header>
                    <TrailBack label="Back to Gestures" />
                    <HeaderTitle>List</HeaderTitle>
                  </Header>
                }
              >
                <List aria-label="Things to do">
                  {model.items.map(({ name, done }) => (
                    <ListItem key={name}>
                      <Item
                        name={name}
                        done={done}
                        onMark={(next) =>
                          send({ _tag: 'ItemMarked', name, done: next })
                        }
                        onRemove={() => send({ _tag: 'ItemRemoved', name })}
                      />
                    </ListItem>
                  ))}
                </List>
                {model.items.length < 5 && (
                  <Button
                    variant="quiet"
                    size="sm"
                    className="mt-4 -ml-3"
                    onClick={() => send({ _tag: 'ItemsRestored' })}
                  >
                    Put them back
                  </Button>
                )}
              </Page>
            </TrailScreen>
          </Trail>
        </TrailNext>
      </Trail>
    </div>
  ),
);
