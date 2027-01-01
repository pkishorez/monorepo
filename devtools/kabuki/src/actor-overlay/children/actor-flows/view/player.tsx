import {
  PauseIcon,
  PlayIcon,
  RotateCcwIcon,
  SkipForwardIcon,
} from 'lucide-react';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@kestack/web-platform/ui/components/select';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import type { FlowSpeed } from '../../../../server/rpc/session/contract/index.ts';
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
import { StatesPlayer } from './states-player.tsx';

type Self = ViewPropsOf<typeof FlowsShape>;

const SPEEDS: ReadonlyArray<FlowSpeed> = ['instant', 0.5, 1, 1.5, 2, 3];

const ITEMS = SPEEDS.map((speed) => ({
  value: `${speed}`,
  label: speed === 'instant' ? 'Instant' : `${speed}×`,
}));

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
      {isAgain ? 'Again' : 'Play'}
    </Button>
  );
}

function Speed(self: Self) {
  const { speed } = self.model;
  const playing = isPlaying(self);
  return (
    <Select
      items={ITEMS}
      value={`${speed}`}
      disabled={playing && speed === 'instant'}
      onValueChange={(next) => {
        const picked = SPEEDS.find((one) => `${one}` === next);
        if (picked !== undefined)
          self.send({ _tag: 'SpeedPicked', speed: picked });
      }}
    >
      <SelectTrigger aria-label="Speed" className="w-26 shrink-0">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {ITEMS.map(({ value, label }) => (
          <SelectItem
            key={value}
            value={value}
            disabled={playing && value === 'instant'}
          >
            {label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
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

function PlayAll({ send }: Self) {
  return (
    <Button onClick={() => send({ _tag: 'Played' })}>
      <PlayIcon aria-hidden />
      Play all
    </Button>
  );
}

const FOOT_CLASS =
  'flex shrink-0 flex-col gap-2 border-t-(length:--hairline) border-border px-4 pt-3 pb-[max(1rem,var(--safe-bottom,0px))]';

export function Player(self: Self) {
  const isReady = !isOwn(self);
  if (isComponent(self))
    return (
      <div className={FOOT_CLASS}>
        {isPlaying(self) ? <StatesPlayer {...self} /> : <PlayAll {...self} />}
      </div>
    );
  return (
    <div className={FOOT_CLASS}>
      <div className="flex gap-2">
        <Play {...self} />
        {isReady && <Next {...self} />}
      </div>
      <div className="flex items-center gap-4">
        <Speed {...self} />
        <span className="flex-1 text-caption text-muted-foreground tabular-nums">
          {placeInList(self)}
        </span>
        {isReady && <Autoplay {...self} />}
      </div>
    </div>
  );
}
