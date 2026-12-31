import { PauseIcon, PlayIcon, SquareIcon } from 'lucide-react';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@kestack/web-platform/ui/components/segmented-control';
import type { FlowSpeed } from '../../../../../../../../server/rpc/session/contract/index.ts';

const SPEEDS: ReadonlyArray<{
  readonly speed: FlowSpeed;
  readonly name: string;
}> = [
  { speed: 'instant', name: 'Instant' },
  { speed: 0.5, name: '0.5×' },
  { speed: 1, name: '1×' },
  { speed: 1.5, name: '1.5×' },
  { speed: 2, name: '2×' },
  { speed: 3, name: '3×' },
];

export function Player({
  speed,
  isPlaying,
  isPaused,
  onSpeed,
  onPlay,
  onPause,
  onResume,
  onStop,
}: {
  readonly speed: FlowSpeed;
  readonly isPlaying: boolean;
  readonly isPaused: boolean;
  readonly onSpeed: (speed: FlowSpeed) => void;
  readonly onPlay: () => void;
  readonly onPause: () => void;
  readonly onResume: () => void;
  readonly onStop: () => void;
}) {
  return (
    <div className="flex shrink-0 flex-col gap-3 border-t border-border px-4 py-3">
      <SegmentedControl
        aria-label="Speed"
        size="sm"
        value={`${speed}`}
        onValueChange={(next) => {
          const picked = SPEEDS.find((one) => `${one.speed}` === next);
          if (picked !== undefined) onSpeed(picked.speed);
        }}
      >
        {SPEEDS.map((one) => (
          <SegmentedControlItem
            key={one.speed}
            value={`${one.speed}`}
            disabled={isPlaying && one.speed === 'instant'}
          >
            {one.name}
          </SegmentedControlItem>
        ))}
      </SegmentedControl>
      {isPlaying ? (
        <div className="flex gap-2">
          <Button
            variant="secondary"
            className="flex-1"
            labels={['Pause', 'Go on']}
            onClick={isPaused ? onResume : onPause}
          >
            {isPaused ? <PlayIcon aria-hidden /> : <PauseIcon aria-hidden />}
            {isPaused ? 'Go on' : 'Pause'}
          </Button>
          <Button variant="secondary" onClick={onStop}>
            <SquareIcon aria-hidden />
            Stop
          </Button>
        </div>
      ) : (
        <Button onClick={onPlay}>
          <PlayIcon aria-hidden />
          Play
        </Button>
      )}
    </div>
  );
}
