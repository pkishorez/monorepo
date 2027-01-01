import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@kestack/web-platform/ui/components/select';
import { cn } from '@kestack/web-platform/ui/foundations';
import type { FlowSpeed } from '../../../../server/rpc/session/contract/index.ts';
import { isComponent, isPlaying, statesPace } from '../shared/index.ts';
import type { FlowsShape } from '../shape.ts';

const WATCHED: ReadonlyArray<FlowSpeed> = [0.5, 1, 1.5, 2, 3];

const ALL: ReadonlyArray<FlowSpeed> = ['instant', ...WATCHED];

const said = (speed: FlowSpeed) =>
  speed === 'instant' ? 'Instant' : `${speed}×`;

export function Speed({
  className,
  ...self
}: ViewPropsOf<typeof FlowsShape> & { readonly className: string }) {
  const isOfStates = isComponent(self);
  const speeds = isOfStates ? WATCHED : ALL;
  const speed = isOfStates ? statesPace(self) : self.model.speed;
  const playing = isPlaying(self);
  return (
    <Select
      items={speeds.map((one) => ({ value: `${one}`, label: said(one) }))}
      value={`${speed}`}
      disabled={playing && speed === 'instant'}
      onValueChange={(next) => {
        const picked = speeds.find((one) => `${one}` === next);
        if (picked !== undefined)
          self.send({ _tag: 'SpeedPicked', speed: picked });
      }}
    >
      <SelectTrigger
        aria-label="Speed"
        className={cn('shrink-0 tabular-nums', className)}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {speeds.map((one) => (
          <SelectItem
            key={one}
            value={`${one}`}
            disabled={playing && one === 'instant'}
          >
            {said(one)}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
