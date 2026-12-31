import { Maximize2Icon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  canStopScenes,
  cardProblem,
  eventGroups,
  flowGroups,
  isBusy,
  isGoing,
  places,
  sceneRows,
  scenesSaid,
} from '../shared/index.ts';
import { Card } from '../../../../../../../view/shared/index.ts';
import type { PlayShape } from '../shape.ts';
import { GoTo } from './go-to.tsx';
import { Moves } from './moves.tsx';
import { Scenes } from './scenes.tsx';
import { Speed } from './speed.tsx';

function Problem({ says }: { readonly says: string | null }) {
  return says === null ? null : (
    <p
      role="alert"
      className="text-caption wrap-anywhere text-pretty text-destructive"
    >
      {says}
    </p>
  );
}

export function Body(self: ViewPropsOf<typeof PlayShape>) {
  const { model, props, send } = self;
  const busy = isBusy(self);
  const go = (id: string) => send({ _tag: 'ScenePlayed', id });
  const fold = (id: string, isOpen: boolean) =>
    send({ _tag: 'Folded', id, isOpen });
  const flows = flowGroups(self);
  const speed = (
    <Speed
      speed={props.speed}
      onPick={(picked) => send({ _tag: 'SpeedPicked', speed: picked })}
    />
  );
  const moves = (
    <Moves
      flows={flows}
      events={eventGroups(self)}
      speed={props.isCard ? undefined : speed}
      isBusy={busy}
      onPlay={(id) => send({ _tag: 'MovePlayed', id })}
      onStop={() => send({ _tag: 'Stopped' })}
      onFold={fold}
    />
  );
  if (props.isCard)
    return (
      <Card>
        <div className="flex shrink-0 items-center justify-between gap-2 px-4 pt-2 pb-1">
          <GoTo
            places={places(self)}
            isGoing={isGoing(self)}
            isBusy={busy}
            onGo={go}
          />
          <Button
            variant="quiet"
            size="icon-sm"
            flush="end"
            className="ms-auto"
            aria-label="All of DevTools"
            onClick={() => send({ _tag: 'Widened' })}
          >
            <Maximize2Icon aria-hidden />
          </Button>
        </div>
        <div className="flex min-h-0 flex-col gap-6 overflow-y-auto overscroll-contain px-4 pb-4">
          <Problem says={cardProblem(self)} />
          {moves}
        </div>
        {flows.length > 0 && (
          <div className="flex shrink-0 justify-center border-t border-border px-4 py-3">
            {speed}
          </div>
        )}
      </Card>
    );
  return (
    <div className="flex min-h-0 flex-1 flex-col gap-6 overflow-y-auto overscroll-contain pb-20">
      <div className="flex flex-col gap-6 px-4 pt-1">
        <Problem says={model.refused} />
        {moves}
      </div>
      <Scenes
        rows={sceneRows(self)}
        said={scenesSaid(self)}
        isBusy={busy}
        canStop={canStopScenes(self)}
        onGo={go}
        onFold={fold}
        onPlayAll={() => send({ _tag: 'AllPlayed' })}
        onStop={() => send({ _tag: 'Stopped' })}
      />
    </div>
  );
}
