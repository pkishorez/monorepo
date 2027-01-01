import { ChevronLeftIcon } from 'lucide-react';
import { useLayoutEffect, useRef } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { StatusDot } from '@kestack/web-platform/ui/blocks/status-dot';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@kestack/web-platform/ui/components/segmented-control';
import {
  componentShown,
  currentStep,
  flowName,
  flowSaid,
  isPreparing,
  isStill,
  partRows,
} from '../shared/index.ts';
import type { FlowsShape } from '../shape.ts';
import { Speed } from './speed.tsx';
import { StatesPlayer } from './states-player.tsx';

type Self = ViewPropsOf<typeof FlowsShape>;

function States(self: Self) {
  const now = currentStep(self);
  const row = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const at = row.current;
    const one = at?.querySelector<HTMLElement>('[data-now]');
    if (!at || !one) return;
    at.scrollLeft = one.offsetLeft - (at.clientWidth - one.offsetWidth) / 2;
  }, [now]);
  return (
    <div
      ref={row}
      className="relative -mx-3 overflow-x-auto overscroll-x-contain px-3 [scrollbar-width:none]"
    >
      <SegmentedControl
        aria-label="States"
        className="max-w-none"
        value={`${now}`}
        onValueChange={(to) => self.send({ _tag: 'Sought', to: Number(to) })}
      >
        {partRows(self).map(({ name }, index) => (
          <SegmentedControlItem
            key={name}
            value={`${index}`}
            data-now={index === now ? '' : undefined}
            className="h-11 flex-none pointer-fine:h-control-sm"
          >
            {name}
          </SegmentedControlItem>
        ))}
      </SegmentedControl>
    </div>
  );
}

export function Strip(self: Self) {
  if (componentShown(self) === null) return null;
  return (
    <div className="flex flex-col gap-2 p-3 pt-1">
      <div className="flex h-11 items-center gap-1 pe-(--close-room,0px)">
        <Button
          variant="ghost"
          size="icon"
          className="-ms-2"
          aria-label="Back to all its states"
          onClick={() => self.send({ _tag: 'Stopped' })}
        >
          <ChevronLeftIcon aria-hidden />
        </Button>
        <h2 className="min-w-0 truncate text-bar">{flowName(self)}</h2>
        <span
          role="status"
          className="ms-1 flex shrink-0 items-center gap-1.5 text-caption text-muted-foreground tabular-nums"
        >
          {!isStill(self) && (
            <StatusDot tone={isPreparing(self) ? 'busy' : 'ready'} />
          )}
          {flowSaid(self)}
        </span>
        <Speed {...self} className="ms-auto w-24" />
      </div>
      <States {...self} />
      <StatesPlayer {...self} />
    </div>
  );
}
