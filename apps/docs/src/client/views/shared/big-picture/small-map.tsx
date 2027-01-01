import { useMemo } from 'react';
import { strong } from '../colours/index.ts';
import { middlesIn, shareTold, toldTopics } from './story/index.ts';
import { useRoom, useTelling } from './player/index.ts';

const DOWN = 13;
const GAP = 4;
const WIDTH = 12;
const HEIGHT = 8;

export function SmallMap() {
  const { root } = useRoom();
  const { story, at, word, told, hasBegun, isOver } = useTelling();
  const topic = hasBegun && !isOver ? story[at]?.topic : undefined;
  const here = topic?.isNested ? topic.above : topic;
  const { topics, middles, left, width, height } = useMemo(() => {
    const at = middlesIn(root, {
      width: () => WIDTH,
      below: (one) => one.topics,
      gap: GAP,
    });
    const all = toldTopics(root);
    const first = Math.min(...at.values()) - WIDTH / 2;
    return {
      topics: all,
      middles: at,
      left: first,
      width: Math.max(...at.values()) + WIDTH / 2 - first,
      height: (Math.max(...all.map(({ depth }) => depth)) + 1) * DOWN,
    };
  }, [root]);
  return (
    <svg
      viewBox={`${left} 0 ${width} ${height}`}
      aria-hidden="true"
      className="relative h-9 w-12 shrink-0 overflow-visible"
    >
      {topics.map((one) => {
        const share =
          one === here ? shareTold(story, at, word) : told.has(one) ? 1 : 0;
        const x = (middles.get(one) ?? 0) - WIDTH / 2;
        return (
          <g
            key={one.id}
            transform={`translate(${x} ${one.depth * DOWN + (DOWN - HEIGHT) / 2})`}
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
      })}
    </svg>
  );
}
