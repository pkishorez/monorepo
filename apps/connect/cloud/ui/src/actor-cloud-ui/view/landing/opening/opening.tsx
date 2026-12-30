import { useEffect, useEffectEvent } from 'react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Roll } from '@kestack/web-platform/ui/components/roll';
import { useSteady } from './steady.ts';
import { firstName, words } from './words.ts';
import type { Step } from './words.ts';

export function Opening({
  name,
  step,
  part,
  isLong,
  onReady,
  onSignOut,
}: {
  readonly name: string;
  readonly step: Step;
  readonly part: number | null;
  readonly isLong: boolean;
  readonly onReady: () => void;
  readonly onSignOut: () => void;
}) {
  const shown = useSteady<Step>('opening', step);
  const ready = useEffectEvent(onReady);
  const isReady = shown === 'ready';
  useEffect(() => {
    if (isReady) ready();
  }, [isReady]);
  const called = firstName(name);
  const says = words(shown, null);
  return (
    <div className="flex flex-col items-center gap-2 text-center">
      <h1 className="text-[2rem] leading-[1.1] font-semibold tracking-tight text-balance">
        {called === '' ? 'Welcome' : `Welcome, ${called}`}
      </h1>
      <p role="status" className="text-body text-muted-foreground tabular-nums">
        <Roll says={says} className="justify-items-center">
          {words(shown, part)}
        </Roll>
      </p>
      {isLong && !isReady && (
        <Button
          variant="ghost"
          size="sm"
          className="mt-2 transition-opacity duration-300 ease-out starting:opacity-0"
          onClick={onSignOut}
        >
          Sign out
        </Button>
      )}
    </div>
  );
}
