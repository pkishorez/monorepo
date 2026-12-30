import {
  SegmentedControl,
  SegmentedControlItem,
} from '@kestack/web-platform/ui/components/segmented-control';
import type { Speed as Value } from '../../../../../../../shared/index.ts';

const SPEEDS: ReadonlyArray<{
  readonly speed: Value;
  readonly name: string;
}> = [
  { speed: 0, name: 'Instant' },
  { speed: 0.5, name: 'Fast' },
  { speed: 1, name: 'Normal' },
  { speed: 3, name: 'Slow' },
];

export function Speed({
  speed,
  onPick,
}: {
  readonly speed: Value;
  readonly onPick: (speed: Value) => void;
}) {
  return (
    <SegmentedControl
      aria-label="Speed"
      size="sm"
      value={`${speed}`}
      onValueChange={(next) => {
        const picked = SPEEDS.find((one) => `${one.speed}` === next);
        if (picked !== undefined) onPick(picked.speed);
      }}
    >
      {SPEEDS.map((one) => (
        <SegmentedControlItem key={one.speed} value={`${one.speed}`}>
          {one.name}
        </SegmentedControlItem>
      ))}
    </SegmentedControl>
  );
}
