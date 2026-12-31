import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Button } from '@kestack/web-platform/ui/components/button';
import { TabsPanel } from '@kestack/web-platform/ui/components/tabs';
import { canTurn, hasFakes, shownToPlay } from '../shared/index.ts';
import type { FakeModeShape } from '../shape.ts';

type BodyProps = ViewPropsOf<typeof FakeModeShape> & {
  readonly hasScenes: boolean;
  readonly flows: ReactNode;
  readonly play: ReactNode;
  readonly fakes: ReactNode;
};

const PANEL = 'relative flex min-h-0 flex-col overflow-hidden';

export function Body(self: BodyProps) {
  const { props, hasScenes, flows, play, fakes, send } = self;
  if (!hasFakes(self)) return null;
  const isFlows = shownToPlay(self) === 'Flows';
  const toPlay = (
    <>
      {isFlows ? flows : play}
      {!props.isCard && canTurn(self, hasScenes) && (
        <div className="flex shrink-0 border-t border-border px-2 py-1">
          <Button
            variant="quiet"
            size="sm"
            onClick={() =>
              send({ _tag: 'Turned', to: isFlows ? 'Scenes' : 'Flows' })
            }
          >
            {!isFlows && <ChevronLeftIcon aria-hidden />}
            {isFlows ? 'Scenes and Moves' : 'Flows'}
            {isFlows && <ChevronRightIcon aria-hidden />}
          </Button>
        </div>
      )}
    </>
  );
  if (props.isCard) return toPlay;
  return (
    <>
      <TabsPanel value="play" className={PANEL}>
        {toPlay}
      </TabsPanel>
      <TabsPanel value="fakes" className={PANEL}>
        {fakes}
      </TabsPanel>
    </>
  );
}
