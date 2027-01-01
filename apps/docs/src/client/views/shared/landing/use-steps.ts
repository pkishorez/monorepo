import { useEffect, useRef, useState } from 'react';
import { useInView, useReducedMotion } from 'motion/react';

export const useSteps = (seconds: readonly number[]) => {
  const ref = useRef<HTMLDivElement>(null);
  const isInView = useInView(ref, { amount: 0.4 });
  const isStill = useReducedMotion() === true;
  const [step, setStep] = useState(0);
  const stays = seconds[step] ?? 1;
  const count = seconds.length;
  useEffect(() => {
    if (!isInView || isStill) return;
    const next = setTimeout(() => setStep((step + 1) % count), stays * 1000);
    return () => clearTimeout(next);
  }, [isInView, isStill, step, stays, count]);
  return { ref, step: isStill ? count - 1 : step };
};
