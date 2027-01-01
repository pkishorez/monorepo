import { useMemo } from 'react';
import { strong } from '../colours/index.ts';
import { spotsFor } from './stage/index.ts';
import { shareTold } from './story/index.ts';
import { useRoom, useTelling } from './player/index.ts';

const ACROSS = 30;
const DOWN = 14;
const WIDTH = 22;
const HEIGHT = 10;

export function SmallMap() {
  const { root } = useRoom();
  const { story, at, word, told, hasBegun, isOver } = useTelling();
  const topic = hasBegun && !isOver ? story[at]?.topic : undefined;
  const here = topic?.isDeeper ? topic.above : topic;
  const blocks = useMemo(() => {
    const spots = [...spotsFor(root, false)].filter(([one]) => !one.isDeeper);
    const top = Math.min(...spots.map(([, { y }]) => y));
    return new Map(
      spots.map(([one, { y, height }]) => [
        one,
        {
          x: one.depth * ACROSS + 2,
          y: ((y - top) / (height + 20)) * DOWN + 2,
        },
      ]),
    );
  }, [root]);
  const all = [...blocks];
  const width = Math.max(...all.map(([, { x }]) => x)) + WIDTH + 2;
  const height = Math.max(...all.map(([, { y }]) => y)) + HEIGHT + 2;
  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      aria-hidden="true"
      className="h-9 w-22 shrink-0 overflow-visible"
    >
      {all.map(([one, { x, y }]) => {
        const from = one.above && blocks.get(one.above);
        return (
          from && (
            <path
              key={one.id}
              d={`M${from.x + WIDTH} ${from.y + 5}C${from.x + WIDTH + 4} ${from.y + 5} ${x - 4} ${y + 5} ${x} ${y + 5}`}
              fill="none"
              stroke="var(--line)"
              strokeWidth="1.5"
            />
          )
        );
      })}
      {all.map(([one, { x, y }]) => {
        const share =
          one === here ? shareTold(story, at, word) : told.has(one) ? 1 : 0;
        return (
          <g key={one.id} transform={`translate(${x} ${y})`}>
            <rect width={WIDTH} height={HEIGHT} rx="3.5" fill="var(--line)" />
            <rect
              width={WIDTH}
              height={HEIGHT}
              rx="3.5"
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
                rx="5"
                fill="none"
                stroke="var(--foreground)"
                strokeWidth="1.8"
              />
            )}
          </g>
        );
      })}
    </svg>
  );
}
