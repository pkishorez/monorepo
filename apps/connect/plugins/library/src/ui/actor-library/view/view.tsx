import { Schema } from 'effect';
import type { ComponentProps } from 'react';
import { PageShell, PageStack } from '@kestack/connect-plugin/ui';
import {
  Tabs,
  TabsList,
  TabsPanel,
  TabsPanels,
  TabsTab,
} from '@kestack/web-platform/ui/components/tabs';
import {
  computerOf,
  foundOf,
  heardOf,
  insideOf,
  isSearching,
  nextOf,
  ofKind,
  openedOf,
  placeName,
  View,
} from '../logic/shared/index.ts';
import { Choosing } from './choosing.tsx';
import { Filing, Naming, Remove, Rename } from './filing.tsx';
import { ItemPage } from './item.tsx';
import { Notices } from './notice.tsx';
import type { BodyProps, Self } from './props.ts';
import { Rows } from './row.tsx';
import { Nothing, Waiting } from './shared/index.ts';
import { KindSwitch, OnlyFrom, SearchField, Tools } from './tools.tsx';
import { Troubles } from './trouble.tsx';
import { Vault } from './vault.tsx';

function Found({ self }: { readonly self: Self }) {
  const items = foundOf(self);
  return items.length === 0 ? (
    <Nothing title="Nothing matches" text="Try fewer words." />
  ) : (
    <Rows self={self} items={items} label="Found" showPlace />
  );
}

function Next({ self }: { readonly self: Self }) {
  const items = nextOf(self);
  if (items.length > 0)
    return <Rows self={self} items={items} label="Up next" />;
  return heardOf(self) ? (
    <Nothing
      title="All caught up"
      text="Open the chat and ask to line up something to watch or read."
    />
  ) : (
    <Waiting />
  );
}

const isView = Schema.is(View);

function Home({ self }: { readonly self: Self }) {
  return (
    <Tabs
      value={self.model.view}
      onValueChange={(view) => {
        if (isView(view)) self.send({ _tag: 'ViewPicked', view });
      }}
      className="flex-1 gap-0"
    >
      <TabsList
        aria-label="Where"
        className="mb-2 flex w-full max-w-md shrink-0"
      >
        <TabsTab value="next">Up next</TabsTab>
        <TabsTab value="vault">Vault</TabsTab>
      </TabsList>
      <OnlyFrom self={self} />
      <TabsPanels className="-mx-4 flex-1">
        <TabsPanel value="next" className="px-4">
          <Next self={self} />
        </TabsPanel>
        <TabsPanel value="vault" className="px-4">
          <Vault self={self} />
        </TabsPanel>
      </TabsPanels>
    </Tabs>
  );
}

function Place({
  self,
  place,
}: {
  readonly self: Self;
  readonly place: string;
}) {
  const items = insideOf(self, place);
  const mixed = new Set(items.map(({ kind }) => kind)).size > 1;
  const shown = mixed ? ofKind(items, self.model.show) : items;
  return (
    <>
      <OnlyFrom self={self} />
      {mixed && <KindSwitch self={self} />}
      {shown.length === 0 ? (
        <Nothing
          title="Nothing here"
          text="Open the chat and ask to keep something here."
        />
      ) : (
        <Rows self={self} items={shown} label="Kept" />
      )}
    </>
  );
}

type ShellProps = ComponentProps<typeof PageShell>;

function Main({
  self,
  inner,
  children,
}: Pick<ShellProps, 'inner' | 'children'> & { readonly self: Self }) {
  return (
    <PageShell {...(inner && { inner })} end={<Tools self={self} />}>
      <div className="flex flex-1 flex-col pb-20">
        <Troubles self={self} />
        <SearchField self={self} />
        {isSearching(self) ? <Found self={self} /> : children}
      </div>
    </PageShell>
  );
}

function PlacePage({
  self,
  place,
}: {
  readonly self: Self;
  readonly place: string;
}) {
  return (
    <Main
      self={self}
      inner={{
        title: placeName(place),
        line: `${insideOf(self, place).length} kept · ${computerOf(self)?.name ?? 'All Computers'}`,
        back: 'the Vault',
        onBack: () => self.send({ _tag: 'PlacePicked', place: null }),
      }}
    >
      <Place self={self} place={place} />
    </Main>
  );
}

export function Body({ opened, playing, ...self }: BodyProps) {
  const item = openedOf(self);
  const { place } = self.model;
  return (
    <PageStack
      over={
        <>
          {playing}
          <Choosing self={self} />
          <Filing self={self} />
          <Naming self={self} />
          <Rename self={self} />
          <Remove self={self} />
          <Notices self={self} />
        </>
      }
    >
      <Main self={self}>
        <Home self={self} />
      </Main>
      {place !== null && <PlacePage self={self} place={place} />}
      {item !== null && (
        <ItemPage self={self} item={item}>
          {opened}
        </ItemPage>
      )}
    </PageStack>
  );
}
