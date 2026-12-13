import type { ReactNode } from 'react';
import { Schema } from 'effect';
import {
  Tabs,
  TabsList,
  TabsPanel,
  TabsPanels,
  TabsTab,
} from '@kestack/web-platform/ui/components/tabs';
import { Tab, tabOf } from '../logic/shared/index.ts';
import type { Self } from './props.ts';

const NAMES: Readonly<Record<Tab, string>> = {
  summary: 'Summary',
  transcript: 'Transcript',
  read: 'Read',
};

const isTab = Schema.is(Tab);

const BLEED = '-mx-4 md:-mx-6';

const PANEL = 'px-4 pt-2 md:px-6';

export function Sections({
  self,
  tabs,
  panels,
}: {
  readonly self: Self;
  readonly tabs: ReadonlyArray<Tab>;
  readonly panels: Partial<Readonly<Record<Tab, ReactNode>>>;
}) {
  return (
    <Tabs
      value={tabOf(self)}
      onValueChange={(tab) => {
        if (isTab(tab)) self.send({ _tag: 'TabPicked', tab });
      }}
      className="gap-2"
    >
      {tabs.length > 1 && (
        <TabsList aria-label="What to show">
          {tabs.map((tab) => (
            <TabsTab key={tab} value={tab}>
              {NAMES[tab]}
            </TabsTab>
          ))}
        </TabsList>
      )}
      <TabsPanels className={BLEED}>
        {tabs.map((tab) => (
          <TabsPanel key={tab} value={tab} className={PANEL}>
            {panels[tab]}
          </TabsPanel>
        ))}
      </TabsPanels>
    </Tabs>
  );
}
