import { Minimize2Icon } from 'lucide-react';
import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import {
  Tabs,
  TabsList,
  TabsPanel,
  TabsPanels,
  TabsTab,
} from '@kestack/web-platform/ui/components/tabs';
import { isCard, shownTab, presentTabs } from '../shared/index.ts';
import type { Tab } from '../shared/index.ts';
import type { InspectorShape } from '../shape.ts';

type BodyProps = ViewPropsOf<typeof InspectorShape> & {
  readonly heard: ReadonlyArray<boolean>;
  readonly actors: ReactNode;
  readonly fakeMode: ReactNode;
  readonly console: ReactNode;
};

const PANEL = 'relative flex min-h-0 flex-col overflow-hidden';

const NAMES: Readonly<Record<Tab, string>> = {
  play: 'Play',
  fakes: 'Fakes',
  actors: 'Actors',
  console: 'Console',
};

export function Body(self: BodyProps) {
  const { model, heard, actors, fakeMode, console, send } = self;
  if (isCard(self)) return fakeMode;
  const tabs = presentTabs({ fakes: model.hasFakes, heard });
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
      <div className="flex h-16 shrink-0 items-center justify-between gap-2 pr-1 pl-3">
        <TabsList className="min-w-0">
          {tabs.map((one) => (
            <TabsTab key={one} value={one} aria-label={NAMES[one]}>
              {NAMES[one]}
            </TabsTab>
          ))}
        </TabsList>
        {model.floats && model.hasFakes && (
          <Button
            variant="ghost"
            size="icon"
            aria-label="Make it small"
            onClick={() => send({ _tag: 'Shrunk' })}
          >
            <Minimize2Icon aria-hidden />
          </Button>
        )}
      </div>
      <TabsPanels>
        {fakeMode}
        <TabsPanel value="actors" className={PANEL}>
          {actors}
        </TabsPanel>
        <TabsPanel value="console" className={PANEL}>
          {console}
        </TabsPanel>
      </TabsPanels>
    </Tabs>
  );
}
