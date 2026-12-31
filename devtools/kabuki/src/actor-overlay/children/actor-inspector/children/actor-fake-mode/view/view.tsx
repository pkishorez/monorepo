import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { TabsPanel } from '@kestack/web-platform/ui/components/tabs';
import { hasFakes } from '../shared/index.ts';
import type { FakeModeShape } from '../shape.ts';

type BodyProps = ViewPropsOf<typeof FakeModeShape> & {
  readonly flows: ReactNode;
  readonly fakes: ReactNode;
};

const PANEL = 'relative flex min-h-0 flex-col overflow-hidden';

export function Body(self: BodyProps) {
  const { props, flows, fakes } = self;
  if (!hasFakes(self)) return null;
  if (props.isCard) return flows;
  return (
    <>
      <TabsPanel value="play" className={PANEL}>
        {flows}
      </TabsPanel>
      <TabsPanel value="fakes" className={PANEL}>
        {fakes}
      </TabsPanel>
    </>
  );
}
