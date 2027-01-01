import { BookmarkIcon } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { memo } from 'react';
import { Button, Pressable } from '@kestack/web-platform/ui/components/button';
import type { Marker } from '../../../../plugins/audio-recorder/index.ts';
import { Hint } from '../shared/index.ts';
import { interval } from './clock.ts';
import { GLIDE, Tap } from './motion.ts';

const FADE = {
  initial: { opacity: 0 },
  animate: { opacity: 1 },
  exit: { opacity: 0 },
  transition: GLIDE,
} as const;

interface MarkersProps {
  marks: readonly Marker[];
  select: (marker: Marker) => void;
}

const Named = ({ marker, number }: { marker: Marker; number: number }) => (
  <>
    <span className="grid size-6 place-items-center rounded-full bg-amber-200 text-xs font-semibold text-amber-950">
      {number}
    </span>
    {marker.endMs === undefined ? marker.label : 'Drawing'}
  </>
);

export const MarkerRow = memo(function MarkerRow({
  marks,
  select,
  selected,
  recording,
  hint,
  mark,
}: MarkersProps & {
  selected: string | null;
  recording: boolean;
  hint: string;
  mark: () => void;
}) {
  return (
    <div className="relative flex h-14 items-center gap-1 overflow-x-auto [scrollbar-width:none]">
      <AnimatePresence mode="popLayout" initial={false}>
        {recording && (
          <motion.div
            key="mark"
            layout="position"
            {...FADE}
            className="shrink-0"
          >
            <Button
              variant="secondary"
              className="mr-2 min-h-11 rounded-full"
              onClick={mark}
            >
              <BookmarkIcon size={16} />
              Mark
            </Button>
          </motion.div>
        )}
        {marks.map((m, i) => (
          <Tap
            key={m.id}
            haptic="light"
            layout="position"
            {...FADE}
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            onClick={() => select(m)}
            aria-pressed={selected === m.id}
            className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-full pr-3 pl-2 text-[13px] aria-pressed:bg-foreground/8"
          >
            <Named marker={m} number={i + 1} />
            <span className="text-xs text-muted-foreground tabular-nums">
              {interval(m)}
            </span>
          </Tap>
        ))}
        {!marks.length && (
          <motion.div
            key={hint}
            layout="position"
            {...FADE}
            className="shrink-0"
          >
            <Hint>{hint}</Hint>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
});

export const MarkerList = memo(function MarkerList({
  marks,
  select,
}: MarkersProps) {
  return (
    <div className="h-50 overflow-auto sm:h-54">
      {marks.map((m, i) => (
        <Pressable
          key={m.id}
          haptic="light"
          onClick={() => select(m)}
          className="flex min-h-12 w-full items-center gap-3 border-b border-foreground/10 text-left text-sm"
        >
          <Named marker={m} number={i + 1} />
          <span className="ml-auto text-muted-foreground tabular-nums">
            {interval(m)}
          </span>
        </Pressable>
      ))}
      {!marks.length && <Hint>Bookmarks and drawings appear here.</Hint>}
    </div>
  );
});
