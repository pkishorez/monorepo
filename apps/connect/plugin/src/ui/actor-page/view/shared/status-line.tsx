import { AnimatePresence, motion } from 'motion/react';
import { StatusDot } from '@kestack/web-platform/ui/blocks/status-dot';
import type { Line } from '../../logic/shared/index.js';

const FADE = { duration: 0.15, ease: 'easeOut' } as const;

export function StatusLine({ line }: { readonly line: Line }) {
  return (
    <span className="grid h-5 min-w-0 text-caption/5 text-muted-foreground *:[grid-area:1/1]">
      <AnimatePresence initial={false}>
        <motion.span
          key={line.text}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={FADE}
          className="flex min-w-0 items-center gap-1.5"
        >
          {line.tone !== null && <StatusDot tone={line.tone} />}
          <span className="min-w-0 truncate">{line.text}</span>
        </motion.span>
      </AnimatePresence>
    </span>
  );
}
