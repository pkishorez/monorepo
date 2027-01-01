import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@kestack/web-platform/ui/components/select';
import { cn } from '@kestack/web-platform/ui/foundations';
import type { FlowSpeed } from '../../../../server/rpc/session/contract/index.ts';
import { isComponent, isPlaying } from '../shared/index.ts';
import type { FlowsShape } from '../shape.ts';

const WATCHED: ReadonlyArray<FlowSpeed> = [0.5, 1, 1.5, 2, 3];

const ALL: ReadonlyArray<FlowSpeed> = ['instant', ...WATCHED];

const said = (speed: FlowSpeed) =>
  speed === 'instant' ? 'Instant' : `${speed}×`;

const faster = (speed: FlowSpeed) =>
  WATCHED[(WATCHED.indexOf(speed) + 1) % WATCHED.length]!;

export function NextSpeed({ model, send }: ViewPropsOf<typeof FlowsShape>) {
  const { speed } = model;
  return (
    <Button
      variant="ghost"
      size="icon"
      className="tabular-nums"
      aria-label={`Speed, ${said(speed)}`}
      title="Speed"
      onClick={() => send({ _tag: 'SpeedPicked', speed: faster(speed) })}
    >
      {said(speed)}
    </Button>
  );
}

export function Speed({
  className,
  ...self
}: ViewPropsOf<typeof FlowsShape> & { readonly className: string }) {
  const speeds = isComponent(self) ? WATCHED : ALL;
  const { speed } = self.model;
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
