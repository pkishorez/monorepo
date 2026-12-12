import type { ReactNode, Ref } from 'react';
import { motion, type MotionValue } from 'motion/react';
import { Bar } from './bar.js';

export function Frame({
  title,
  end,
  layers,
  slid,
  under = false,
  covered = false,
  children,
}: {
  readonly title: ReactNode;
  readonly end?: Ref<HTMLDivElement>;
  readonly layers?: Ref<HTMLDivElement>;
  readonly slid?: MotionValue<string>;
  readonly under?: boolean;
  readonly covered?: boolean;
  readonly children: ReactNode;
}) {
  return (
    <section
      data-place="page"
      className="@container/page relative h-full min-h-0 overflow-hidden bg-background text-foreground"
    >
      <motion.div
        inert={covered}
        {...(slid && { style: { x: slid } })}
        className="isolate flex h-full min-h-0 flex-col"
      >
        <Bar title={title} slot={end} under={under} />
        <div className="relative min-h-0 flex-1 overflow-hidden *:absolute *:inset-0">
          {children}
        </div>
      </motion.div>
      <div ref={layers} className="contents" />
    </section>
  );
}
