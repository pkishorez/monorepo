import { motion } from 'motion/react';
import { useEffect, useState } from 'react';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';

const TICK = 100;

const LEAVES = { delay: 0.3, duration: 0.2 };

const useSeconds = () => {
  const [seconds, setSeconds] = useState(0);
  useEffect(() => {
    const from = performance.now();
    const ticking = setInterval(
      () => setSeconds((performance.now() - from) / 1_000),
      TICK,
    );
    return () => clearInterval(ticking);
  }, []);
  return seconds;
};

export function Preparing() {
  const seconds = useSeconds();
  return (
    <motion.div
      data-slot="preparing"
      exit={{ opacity: 0, transition: LEAVES }}
      className="flex h-10 items-center gap-2 rounded-full border border-border bg-popover ps-3 pe-4 text-label text-popover-foreground shadow-popup"
    >
      <Spinner label="Preparing" />
      <span aria-hidden>Preparing</span>
      <span aria-hidden className="text-muted-foreground tabular-nums">
        {seconds.toFixed(1)} s
      </span>
    </motion.div>
  );
}
