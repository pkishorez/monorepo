import { useMemo } from 'react';
import { strong } from '../colours/index.ts';
import { rowsUnder, shareTold } from './story/index.ts';
import { useRoom, useTelling } from './player/index.ts';

const ACROSS = 27;
const DOWN = 12;
const WIDTH = 23;
const HEIGHT = 8;

export function SmallMap() {
  const { root } = useRoom();
  const { story, at, word, told, hasBegun, isOver } = useTelling();
  const topic = hasBegun && !isOver ? story[at]?.topic : undefined;
  const here = topic?.isNested ? topic.above : topic;
  const rows = useMemo(() => rowsUnder(root), [root]);
  const width = Math.max(...rows.map((row) => row.length)) * ACROSS;
  return (
    <svg
      viewBox={`0 0 ${width} ${rows.length * DOWN}`}
      aria-hidden="true"
      className="h-9 w-9 shrink-0 overflow-visible"
    >
      {rows.flatMap((row, y) =>
        row.map((one, x) => {
          const share =
            one === here ? shareTold(story, at, word) : told.has(one) ? 1 : 0;
          const left = (width - row.length * ACROSS) / 2 + x * ACROSS + 2;
          return (
            <g
              key={one.id}
              transform={`translate(${left} ${y * DOWN + (DOWN - HEIGHT) / 2})`}
            >
              <rect width={WIDTH} height={HEIGHT} rx="3" fill="var(--line)" />
              <rect
                width={WIDTH}
                height={HEIGHT}
                rx="3"
                fill={strong('clay')}
                className="transition-[clip-path] duration-300 ease-linear"
                style={{ clipPath: `inset(0 ${(1 - share) * 100}% 0 0)` }}
              />
              {one === here && (
                <rect
                  x="-1.6"
                  y="-1.6"
                  width={WIDTH + 3.2}
                  height={HEIGHT + 3.2}
                  rx="4.5"
                  fill="none"
                  stroke="var(--foreground)"
                  strokeWidth="2.2"
                />
              )}
            </g>
          );
        }),
      )}
    </svg>
  );
}
