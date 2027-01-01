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
import type { Tab } from '../shared/index.ts';
import type { PanelShape } from '../shape.ts';

type BodyProps = ViewPropsOf<typeof PanelShape> & {
  readonly isHeard: boolean;
  readonly actors: ReactNode;
  readonly console: ReactNode;
};

const PANEL = 'relative flex min-h-0 flex-col overflow-hidden';

export function Body({ model, isHeard, actors, console, send }: BodyProps) {
  const { tab } = model;
  if (!isHeard)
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
      <div className="flex h-16 shrink-0 items-center px-3">
        <TabsList className="min-w-0">
          <TabsTab value="actors">Actors</TabsTab>
          <TabsTab value="console">Console</TabsTab>
        </TabsList>
      </div>
      <TabsPanels>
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
