import {
  PauseIcon,
  PlayIcon,
  RotateCcwIcon,
  SkipForwardIcon,
  SquareIcon,
} from 'lucide-react';
import { Button } from '@kestack/web-platform/ui/components/button';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import {
  hasPassed,
  isComponent,
  isOwn,
  isPaused,
  isPlaying,
  nextFlow,
  placeInList,
} from '../shared/index.ts';
import type { FlowsShape } from '../shape.ts';
import { Autoplay } from './autoplay.tsx';
import { Speed } from './speed.tsx';

type Self = ViewPropsOf<typeof FlowsShape>;

function Play(self: Self) {
  const { model, send } = self;
  if (isPlaying(self)) {
    const paused = isPaused(self);
    return (
      <Button
        className="min-w-0 flex-1"
        disabled={model.speed === 'instant'}
        onClick={() => send({ _tag: paused ? 'Resumed' : 'Paused' })}
      >
        {paused ? <PlayIcon aria-hidden /> : <PauseIcon aria-hidden />}
        {paused ? 'Resume' : 'Pause'}
      </Button>
    );
  }
  const isAgain = model.report !== null;
  return (
    <Button
      variant={
        hasPassed(self) && nextFlow(self) !== null ? 'secondary' : 'primary'
      }
      className="min-w-0 flex-1"
      onClick={() => send({ _tag: 'Played' })}
    >
      {isAgain ? <RotateCcwIcon aria-hidden /> : <PlayIcon aria-hidden />}
      {isAgain ? 'Again' : isComponent(self) ? 'Play all' : 'Play'}
    </Button>
  );
}

function Next(self: Self) {
  const next = nextFlow(self);
  return (
    <Button
      variant={hasPassed(self) && next !== null ? 'primary' : 'secondary'}
      className="min-w-0 flex-1"
      aria-label={next === null ? 'Next' : `Next: ${next.name}`}
      title={next?.name}
      disabled={next === null}
      onClick={() => self.send({ _tag: 'NextPlayed' })}
    >
      <SkipForwardIcon aria-hidden />
      Next
    </Button>
  );
}

const FOOT_CLASS =
  'flex shrink-0 flex-col gap-2 border-t-(length:--hairline) border-border px-4 pt-3 pb-[max(1rem,var(--safe-bottom,0px))]';

export function Player(self: Self) {
  const isReady = !isOwn(self) && !isComponent(self);
  return (
    <div className={FOOT_CLASS}>
      <div className="flex gap-2">
        <Play {...self} />
        {isPlaying(self) && (
          <Button
            variant="secondary"
            className="min-w-0 flex-1"
            onClick={() => self.send({ _tag: 'Stopped' })}
          >
            <SquareIcon aria-hidden />
            Stop
          </Button>
        )}
        {isReady && <Next {...self} />}
      </div>
      <div className="flex items-center gap-4">
        <Speed {...self} className="w-26" />
        <span className="flex-1 text-caption text-muted-foreground tabular-nums">
          {isReady && placeInList(self)}
        </span>
        {isReady && <Autoplay {...self} />}
      </div>
    </div>
  );
}
