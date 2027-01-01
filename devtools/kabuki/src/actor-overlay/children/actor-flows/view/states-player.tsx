import { ChevronLeftIcon, ChevronRightIcon, RotateCcwIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Button } from '@kestack/web-platform/ui/components/button';
import { canGoOn, currentStep, isStep } from '../shared/index.ts';
import type { FlowsShape } from '../shape.ts';
import { Autoplay } from './autoplay.tsx';

export function StatesPlayer(self: ViewPropsOf<typeof FlowsShape>) {
  const { send } = self;
  const before = currentStep(self) - 1;
  return (
    <div className="flex items-center gap-2">
      <Button
        variant="secondary"
        size="icon"
        aria-label="Back"
        title="Back"
        disabled={!isStep(self, before)}
        onClick={() => send({ _tag: 'Sought', to: before })}
      >
        <ChevronLeftIcon aria-hidden />
      </Button>
      <Button
        variant="secondary"
        size="icon"
        aria-label="Replay"
        title="Replay"
        onClick={() => send({ _tag: 'Played' })}
      >
        <RotateCcwIcon aria-hidden />
      </Button>
      <Button
        className="min-w-0 flex-1"
        disabled={!canGoOn(self)}
        onClick={() => send({ _tag: 'NextPlayed' })}
      >
        Next
        <ChevronRightIcon aria-hidden />
      </Button>
      <span className="ps-2">
        <Autoplay {...self} />
      </span>
    </div>
  );
}
