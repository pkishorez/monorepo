import { type ComponentType, useEffect, useRef, useState } from 'react';
import { RotateCcwIcon } from 'lucide-react';
import { useInView, useReducedMotion } from 'motion/react';
import { Button } from '@kestack/web-platform/ui/components/button';

export interface SceneProps {
  readonly step: number;
}

export function Figure({
  says,
  seconds,
  Scene,
}: {
  readonly says: string;
  readonly seconds: readonly number[];
  readonly Scene: ComponentType<SceneProps>;
}) {
  const ref = useRef<HTMLElement>(null);
  const isInView = useInView(ref, { amount: 0.6 });
  const isStill = useReducedMotion() === true;
  const [step, setStep] = useState(0);
  const last = seconds.length;
  const stays = seconds[step];
  useEffect(() => {
    if ((!isInView && !isStill) || stays === undefined) return;
    const next = setTimeout(
      () => setStep(isStill ? last : step + 1),
      isStill ? 0 : stays * 1000,
    );
    return () => clearTimeout(next);
  }, [isInView, isStill, last, step, stays]);
  return (
    <figure ref={ref} className="mt-5 mb-1 flex flex-col gap-3 text-foreground">
      <div aria-hidden>
        <Scene step={step} />
      </div>
      <figcaption className="flex min-h-11 items-center justify-between gap-4 text-label font-normal text-pretty text-muted-foreground">
        {says}
        <Button
          variant="ghost"
          size="icon"
          aria-label="Play again"
          className={`-mr-2 shrink-0 text-muted-foreground motion-reduce:hidden transition-opacity duration-200 ${step === last ? '' : 'pointer-events-none opacity-0'}`}
          disabled={step !== last}
          onClick={() => setStep(0)}
        >
          <RotateCcwIcon aria-hidden />
        </Button>
      </figcaption>
    </figure>
  );
}
