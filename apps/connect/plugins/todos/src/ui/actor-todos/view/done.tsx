import { ChevronRightIcon } from 'lucide-react';
import { motion } from 'motion/react';
import type { ReactNode } from 'react';
import {
  Collapsible,
  CollapsiblePanel,
  CollapsibleTrigger,
} from '@kestack/web-platform/ui/components/collapsible';

export function Done({
  count,
  children,
}: {
  readonly count: number;
  readonly children: ReactNode;
}) {
  return (
    <motion.div
      layout="position"
      transition={{ duration: 0.24, ease: [0.32, 0.72, 0, 1] }}
      className="mt-8"
    >
      <Collapsible>
        <CollapsibleTrigger
          chevron={false}
          className="group/done -mx-1 gap-1 px-1 py-1 text-label text-muted-foreground"
        >
          <span>Done</span>
          <span className="text-muted-foreground/70 tabular-nums">{count}</span>
          <ChevronRightIcon
            aria-hidden
            className="text-muted-foreground/70 transition-transform duration-200 ease-out group-data-open/done:rotate-90 motion-reduce:transition-none"
          />
        </CollapsibleTrigger>
        <CollapsiblePanel className="mt-1 transition-[opacity,translate] duration-200 ease-out data-ending-style:opacity-0 data-starting-style:-translate-y-1 data-starting-style:opacity-0 data-ending-style:duration-150 motion-reduce:data-starting-style:translate-y-0">
          {children}
        </CollapsiblePanel>
      </Collapsible>
    </motion.div>
  );
}
