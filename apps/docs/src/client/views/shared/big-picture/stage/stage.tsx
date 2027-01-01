import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import {
  cuesReached,
  isSettled,
  type Moment,
  type Placed,
  type Sight,
  sightOn,
} from '../story/index.ts';
import { createCamera } from './camera.ts';
import { type Block, draw, type Walk } from './draw.ts';
import { type Shot, shotOn, type Size, type Spots } from './shot.ts';
import { spotsFor } from './spots.ts';
import { TopicBlock } from './topic-block.tsx';

const TALL_BELOW = 560;
const ROOM_FOR_NAME = 16;

const inTwoLines = (name: HTMLElement, width: number): readonly Walk[] => {
  const words = (name.textContent ?? '').split(' ');
  const [first = '', second = ''] = words;
  name.replaceChildren(words.join(' '));
  name.removeAttribute('style');
  if (words.length !== 2 || name.offsetWidth <= width - ROOM_FOR_NAME)
    return [];
  const [whole, height] = [name.offsetWidth, name.offsetHeight];
  const [top, bottom] = [first, second].map((text) => {
    const word = document.createElement('span');
    word.textContent = text;
    Object.assign(word.style, {
      position: 'absolute',
      left: '50%',
      top: '50%',
    });
    return word;
  });
  if (!top || !bottom) return [];
  name.replaceChildren(top, bottom);
  Object.assign(name.style, {
    display: 'block',
    position: 'relative',
    width: '0',
    height: `${height * 2}px`,
  });
  const gap = whole - top.offsetWidth - bottom.offsetWidth;
  return [
    { word: top, x: -(bottom.offsetWidth + gap) / 2, y: -height / 2 },
    { word: bottom, x: (top.offsetWidth + gap) / 2, y: height / 2 },
  ];
};

const blocksIn = (
  world: HTMLElement,
  spots: Spots,
): ReadonlyMap<Placed, Block> =>
  new Map(
    [...spots].flatMap(([one, spot]) => {
      const box = world.querySelector<HTMLElement>(`[data-topic="${one.id}"]`);
      const part = (name: string) =>
        box?.querySelector<HTMLElement>(`[data-${name}]`);
      const [room, picture, label, name] = [
        part('room'),
        part('picture'),
        part('label'),
        part('name'),
      ];
      if (!box || !room || !picture || !label || !name) return [];
      return [
        [
          one,
          {
            box,
            room,
            picture,
            label,
            count: part('count') ?? null,
            wire: world.querySelector<SVGPathElement>(
              `[data-wire="${one.id}"]`,
            ),
            walks: inTwoLines(name, spot.width),
          },
        ] as const,
      ];
    }),
  );

const useSize = () => {
  const host = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<Size>();
  useLayoutEffect(() => {
    const element = host.current;
    if (!element) return;
    const watch = new ResizeObserver(() =>
      setSize({ width: element.clientWidth, height: element.clientHeight }),
    );
    watch.observe(element);
    return () => watch.disconnect();
  }, []);
  return { host, size };
};

export function Stage({
  root,
  story,
  at,
  word,
  isPicked,
}: {
  readonly root: Placed;
  readonly story: readonly Moment[];
  readonly at: number;
  readonly word: number;
  readonly isPicked: boolean;
}) {
  const still = useReducedMotion() ?? false;
  const { host, size } = useSize();
  const world = useRef<HTMLDivElement>(null);
  const blocks = useRef<ReadonlyMap<Placed, Block>>(new Map());
  const show = useRef<(shot: Shot) => void>(() => {});
  const [camera] = useState(() => createCamera((shot) => show.current(shot)));
  const isTall = size !== undefined && size.width < TALL_BELOW;
  const spots = useMemo(() => spotsFor(root, isTall), [root, isTall]);
  const now = story[at];
  const framed = useRef<{ spots: Spots; size: Size } | undefined>(undefined);

  useLayoutEffect(() => {
    if (!world.current) return;
    blocks.current = blocksIn(world.current, spots);
    framed.current = undefined;
  }, [spots]);

  useLayoutEffect(() => {
    if (!size || !now || size.width === 0) return;
    show.current = (shot) => {
      if (world.current)
        draw(world.current, blocks.current, spots, shot, size, isTall);
    };
    const frame = (sight: Sight) => shotOn(sight, spots, size, isTall);
    const isNewFrame =
      framed.current?.spots !== spots || framed.current.size !== size;
    framed.current = { spots, size };
    if (isNewFrame || isPicked || still) camera.cut(sightOn(now), frame);
    else camera.move(sightOn(now), frame);
    if (isPicked && !still && !isNewFrame)
      world.current?.parentElement?.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: 700,
        easing: 'ease-out',
      });
  }, [camera, now, size, spots, isTall, isPicked, still]);

  useEffect(() => () => camera.stop(), [camera]);

  const cues = now?.line.cues.get('next');
  const next =
    cues !== undefined && cues <= word && now?.place !== 'inside'
      ? story[at + 1]?.topic
      : undefined;
  const all = [...spots];
  return (
    <div
      ref={host}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden mask-[linear-gradient(transparent,#000_2.5rem,#000_calc(100%-2.5rem),transparent),linear-gradient(90deg,transparent,#000_1rem,#000_calc(100%-1rem),transparent)] mask-intersect md:mask-[linear-gradient(transparent,#000_2.5rem,#000_calc(100%-2.5rem),transparent),linear-gradient(90deg,transparent,#000_6rem,#000_calc(100%-1rem),transparent)]"
    >
      <div ref={world} className="absolute top-0 left-0 origin-top-left">
        <svg className="absolute size-px overflow-visible">
          {all.map(
            ([one]) =>
              one.above && (
                <path
                  key={one.id}
                  data-wire={one.id}
                  fill="none"
                  stroke="var(--line)"
                  strokeWidth="2"
                  strokeLinecap="round"
                  vectorEffect="non-scaling-stroke"
                  opacity={0}
                />
              ),
          )}
        </svg>
        {all.toReversed().map(([one, spot]) => (
          <TopicBlock
            key={`${one.id}-${isTall}`}
            one={one}
            spot={spot}
            cues={cuesReached(story, at, word, one)}
            isSettled={now !== undefined && isSettled(now, one)}
            isNext={one === next}
          />
        ))}
      </div>
    </div>
  );
}
