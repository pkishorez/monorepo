import { useState } from 'react';
import { type MotionValue, useMotionValueEvent } from 'motion/react';
import { Pressable } from '@kestack/web-platform/ui/components/button';
import { type Lesson, stepsIn } from './telling.ts';

export function Steps({
  lesson,
  time,
  onGo,
}: {
  readonly lesson: Lesson;
  readonly time: MotionValue<number>;
  readonly onGo: (time: number) => void;
}) {
  const steps = stepsIn(lesson);
  const [current, setCurrent] = useState(-1);
  useMotionValueEvent(time, 'change', (now) =>
    setCurrent(steps.findLastIndex(({ at }) => at <= now)),
  );
  return (
    <ol aria-label="Steps" className="flex gap-1 pt-1">
      {steps.map(({ id, name, at }, i) => (
        <li key={id} className="flex-1">
          <Pressable
            aria-label={`Step ${i + 1}: ${name}`}
            aria-current={i === current ? 'step' : undefined}
            onClick={() => onGo(at)}
            className="flex min-h-11 w-full items-center justify-center gap-2 rounded-control px-3 text-label text-muted-foreground transition-colors duration-150 hover:bg-foreground/5 aria-[current=step]:bg-foreground/8 aria-[current=step]:text-foreground @2xl/page:justify-start"
          >
            <span className="tabular-nums">{i + 1}</span>
            <span className="hidden truncate @2xl/page:inline">{name}</span>
          </Pressable>
        </li>
      ))}
    </ol>
  );
}
