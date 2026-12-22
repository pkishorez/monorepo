import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import {
  Tabs,
  TabsList,
  TabsPanel,
  TabsPanels,
  TabsTab,
} from '@kestack/web-platform/ui/components/tabs';
import { shownTab, presentTabs } from '../shared/index.ts';
import type { Tab } from '../shared/index.ts';
import type { InspectorShape } from '../shape.ts';

type BodyProps = ViewPropsOf<typeof InspectorShape> & {
  readonly hasScenes: boolean;
  readonly hasFakes: boolean;
  readonly heard: ReadonlyArray<boolean>;
  readonly actors: ReactNode;
  readonly fakes: ReactNode;
  readonly console: ReactNode;
};

const PANEL = 'relative flex min-h-0 flex-col overflow-hidden';

const NAMES: Readonly<Record<Tab, string>> = {
  actors: 'Actors',
  scenes: 'Scenes',
  world: 'World',
  console: 'Console',
};

export function Body({
  model,
  hasScenes,
  hasFakes,
  heard,
  actors,
  fakes,
  console,
  send,
}: BodyProps) {
  const tabs = presentTabs({ scenes: hasScenes, fakes: hasFakes, heard });
  const tab = shownTab(model.tab, tabs);
  if (tab === null)
    return (
      <div className="flex min-h-0 flex-1 items-center justify-center">
        <Spinner label="Connecting to the app" />
      </div>
    );
  return (
    <Tabs
      fill
      value={tab}
      onValueChange={(next) => {
        if (next !== null && next !== tab)
          send({ _tag: 'Switched', tab: next as Tab });
      }}
      className="h-full min-h-0 flex-1 gap-0"
    >
      <div className="flex h-12 shrink-0 items-center px-3">
        <TabsList variant="highlight" className="min-w-0">
          {tabs.map((one) => (
            <TabsTab key={one} value={one} aria-label={NAMES[one]}>
              {NAMES[one]}
            </TabsTab>
          ))}
        </TabsList>
      </div>
      <TabsPanels>
        <TabsPanel value="actors" className={PANEL}>
          {actors}
        </TabsPanel>
        {fakes}
        <TabsPanel value="console" className={PANEL}>
          {console}
        </TabsPanel>
      </TabsPanels>
    </Tabs>
  );
}
