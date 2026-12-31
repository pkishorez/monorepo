import {
  PauseIcon,
  PlayIcon,
  RotateCcwIcon,
  SkipBackIcon,
  SkipForwardIcon,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@kestack/web-platform/ui/components/select';
import type { FlowSpeed } from '../../../../../../../../server/rpc/session/contract/index.ts';
import type { Beside } from '../shape.ts';

const SPEEDS: ReadonlyArray<FlowSpeed> = ['instant', 0.5, 1, 1.5, 2, 3];

const ITEMS = SPEEDS.map((speed) => ({
  value: `${speed}`,
  label: speed === 'instant' ? 'Instant' : `${speed}×`,
}));

function Skip({
  label,
  to,
  onSeek,
  children,
}: {
  readonly label: string;
  readonly to: number | null;
  readonly onSeek: (to: number) => void;
  readonly children: ReactNode;
}) {
  return (
    <Button
      variant="secondary"
      size="icon"
      aria-label={label}
      disabled={to === null}
      onClick={() => to !== null && onSeek(to)}
    >
      {children}
    </Button>
  );
}

export function Player({
  speed,
  isPlaying,
  isPaused,
  beside,
  onSpeed,
  onSeek,
  onPlay,
  onPause,
  onResume,
}: {
  readonly speed: FlowSpeed;
  readonly isPlaying: boolean;
  readonly isPaused: boolean;
  readonly beside: Beside | null;
  readonly onSpeed: (speed: FlowSpeed) => void;
  readonly onSeek: (to: number) => void;
  readonly onPlay: () => void;
  readonly onPause: () => void;
  readonly onResume: () => void;
}) {
  return (
    <div className="flex shrink-0 gap-2 px-4 pb-4 pt-3">
      {beside !== null && (
        <Skip label="Step back" to={beside.back} onSeek={onSeek}>
          <SkipBackIcon aria-hidden />
        </Skip>
      )}
      {isPlaying ? (
        <Button
          variant="secondary"
          className="min-w-0 flex-1"
          labels={['Pause', 'Resume']}
          disabled={speed === 'instant'}
          onClick={isPaused ? onResume : onPause}
        >
          {isPaused ? <PlayIcon aria-hidden /> : <PauseIcon aria-hidden />}
          {isPaused ? 'Resume' : 'Pause'}
        </Button>
      ) : (
        <Button className="min-w-0 flex-1" onClick={onPlay}>
          {beside === null ? (
            <PlayIcon aria-hidden />
          ) : (
            <RotateCcwIcon aria-hidden />
          )}
          {beside === null ? 'Play' : 'Again'}
        </Button>
      )}
      {beside !== null && (
        <Skip label="Step forward" to={beside.next} onSeek={onSeek}>
          <SkipForwardIcon aria-hidden />
        </Skip>
      )}
      <Select
        items={ITEMS}
        value={`${speed}`}
        disabled={isPlaying && speed === 'instant'}
        onValueChange={(next) => {
          const picked = SPEEDS.find((one) => `${one}` === next);
          if (picked !== undefined) onSpeed(picked);
        }}
      >
        <SelectTrigger
          aria-label="Speed"
          className={beside === null ? 'w-26 shrink-0' : 'w-22 shrink-0'}
        >
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {ITEMS.map(({ value, label }) => (
            <SelectItem
              key={value}
              value={value}
              disabled={isPlaying && value === 'instant'}
            >
              {label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
