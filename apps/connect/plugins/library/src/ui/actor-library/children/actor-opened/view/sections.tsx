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
  page: 'Page',
};

const isTab = Schema.is(Tab);

const BLEED = '-mx-4 @3xl/page:-mx-8';

const PANEL = 'px-4 pt-2 pb-8 @3xl/page:px-8';

export function Sections({
  self,
  tabs,
  panels,
  column = '',
  beside = null,
}: {
  readonly self: Self;
  readonly tabs: ReadonlyArray<Tab>;
  readonly panels: Partial<Readonly<Record<Tab, ReactNode>>>;
  readonly column?: string;
  readonly beside?: ReactNode;
}) {
  return (
    <Tabs
      fill
      value={tabOf(self)}
      onValueChange={(tab) => {
        if (isTab(tab)) self.send({ _tag: 'TabPicked', tab });
      }}
      className="gap-2 pt-3"
    >
      {tabs.length > 1 && (
        <div
          className={`flex shrink-0 items-center justify-between gap-2 ${column}`}
        >
          <TabsList aria-label="What to show">
            {tabs.map((tab) => (
              <TabsTab key={tab} value={tab}>
                {NAMES[tab]}
              </TabsTab>
            ))}
          </TabsList>
          {beside}
        </div>
      )}
      <TabsPanels className={BLEED}>
        {tabs.map((tab) => (
          <TabsPanel
            key={tab}
            value={tab}
            className={tab === 'page' ? '' : PANEL}
          >
            {panels[tab]}
          </TabsPanel>
        ))}
      </TabsPanels>
    </Tabs>
  );
}
