import { Maximize2Icon, RotateCcwIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  checkedSaid,
  choices,
  endSaid,
  flowRows,
  isBusy,
  isPaused,
  isPlaying,
  openings,
  partRows,
} from '../shared/index.ts';
import type { FlowsShape } from '../shape.ts';
import { Choices } from './choices.tsx';
import { Player } from './player.tsx';
import { Ready } from './ready.tsx';
import { Story } from './story.tsx';

export function Body(self: ViewPropsOf<typeof FlowsShape>) {
  const { model, props, send } = self;
  const busy = isBusy(self);
  const hasStory = model.story.length > 0;
  const add = (id: string) => send({ _tag: 'Added', id });
  const said = model.refused ?? endSaid(self);
  return (
    <>
      <div className="flex min-h-12 shrink-0 items-center gap-2 pe-2 ps-4 pt-1">
        <h2 className="min-w-0 flex-1 text-label">
          {hasStory ? 'The story' : 'Tell a story'}
        </h2>
        {hasStory && !busy && (
          <Button
            variant="quiet"
            size="sm"
            onClick={() => send({ _tag: 'CutBack', to: 0 })}
          >
            <RotateCcwIcon aria-hidden />
            Start over
          </Button>
        )}
        {props.isCard && (
          <Button
            variant="quiet"
            size="icon-sm"
            aria-label="All of DevTools"
            onClick={() => send({ _tag: 'Widened' })}
          >
            <Maximize2Icon aria-hidden />
          </Button>
        )}
      </div>
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain pb-4">
        {hasStory ? (
          <>
            <Story
              rows={partRows(self)}
              isBusy={busy}
              onTurn={(at) => send({ _tag: 'StepTurned', at })}
              onCutBack={(to) => send({ _tag: 'CutBack', to })}
            />
            {said !== null && (
              <p
                role="status"
                className="px-4 text-caption text-pretty text-muted-foreground tabular-nums"
              >
                {said}
              </p>
            )}
            {!busy && (
              <Choices
                title="What happens next?"
                choices={choices(self)}
                isBusy={false}
                onPick={add}
              />
            )}
          </>
        ) : (
          <>
            <Choices
              title="How does it start?"
              choices={openings(self)}
              isBusy={busy}
              onPick={add}
            />
            <Ready
              rows={flowRows(self)}
              said={checkedSaid(self)}
              isBusy={busy}
              onOpen={(id) => send({ _tag: 'FlowOpened', id })}
              onFold={(id, isOpen) => send({ _tag: 'Folded', id, isOpen })}
              onCheck={(id) => send({ _tag: 'GroupPlayed', id })}
              onStop={() => send({ _tag: 'Stopped' })}
            />
          </>
        )}
      </div>
      {hasStory && (
        <Player
          speed={model.speed}
          isPlaying={isPlaying(self)}
          isPaused={isPaused(self)}
          onSpeed={(speed) => send({ _tag: 'SpeedPicked', speed })}
          onPlay={() => send({ _tag: 'Played' })}
          onPause={() => send({ _tag: 'Paused' })}
          onResume={() => send({ _tag: 'Resumed' })}
          onStop={() => send({ _tag: 'Stopped' })}
        />
      )}
    </>
  );
}
