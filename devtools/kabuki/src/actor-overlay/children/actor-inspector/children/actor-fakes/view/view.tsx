import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { TabsPanel } from '@kestack/web-platform/ui/components/tabs';
import {
  fakesOf,
  hasFakes,
  hasScenes,
  isPlaying,
  scenesOf,
} from '../shared/index.ts';
import type { FakesShape } from '../shape.ts';
import { ScenesList } from './scenes.tsx';
import { WorldList } from './world.tsx';

type BodyProps = ViewPropsOf<typeof FakesShape>;

const PANEL = 'relative flex min-h-0 flex-col overflow-hidden';

export function Body(self: BodyProps) {
  const { model, send } = self;
  return (
    <>
      {hasScenes(self) && (
        <TabsPanel value="scenes" className={PANEL}>
          <ScenesList
            openings={scenesOf(self)}
            playing={isPlaying(self)}
            problem={model.problem}
            onPlay={(id) => send({ _tag: 'Played', id })}
          />
        </TabsPanel>
      )}
      {hasFakes(self) && (
        <TabsPanel value="world" className={PANEL}>
          <WorldList
            fakes={fakesOf(self)}
            onTurn={(fake) => send({ _tag: 'Unfolded', fake })}
            onRun={(fake, control, payload) =>
              send({ _tag: 'Ran', fake, control, payload })
            }
          />
        </TabsPanel>
      )}
    </>
  );
}
