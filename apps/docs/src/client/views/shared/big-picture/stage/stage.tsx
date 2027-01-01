import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useReducedMotion } from 'motion/react';
import {
  cuesReached,
  everyTopic,
  isLit,
  isSameSight,
  type Moment,
  type Placed,
  type Sight,
  sightOn,
} from '../story/index.ts';
import { type Block, draw } from './draw.ts';
import { type Frame, frameFor } from './frame.ts';
import { measuresFor, type Size } from './layout.ts';
import { createMover } from './mover.ts';
import { TopicBlock } from './topic-block.tsx';

const blocksIn = (
  world: HTMLElement,
  all: readonly Placed[],
): ReadonlyMap<Placed, Block> =>
  new Map(
    all.flatMap((one) => {
      const box = world.querySelector<HTMLElement>(`[data-topic="${one.id}"]`);
      const tray = box?.querySelector<HTMLElement>('[data-tray]');
      const film = box?.querySelector<HTMLElement>('[data-film]');
      if (!box || !tray || !film) return [];
      const words = [...box.querySelectorAll<HTMLElement>('[data-word]')].map(
        (element) => ({ element, width: element.offsetWidth }),
      );
      const wire = world.querySelector<SVGPathElement>(
        `[data-wire="${one.id}"]`,
      );
      return [[one, { box, tray, film, wire, words }] as const];
    }),
  );

const useSize = () => {
  const host = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<Size>();
  const [hasFonts, setHasFonts] = useState(false);
  useLayoutEffect(() => {
    const element = host.current;
    if (!element) return;
    const watch = new ResizeObserver(() =>
      setSize({ width: element.clientWidth, height: element.clientHeight }),
    );
    watch.observe(element);
    void document.fonts.ready.then(() => setHasFonts(true));
    return () => watch.disconnect();
  }, []);
  return { host, size, hasFonts };
};

export function Stage({
  root,
  story,
  at,
  word,
  isPicked,
  picks,
  isHeld,
}: {
  readonly root: Placed;
  readonly story: readonly Moment[];
  readonly at: number;
  readonly word: number;
  readonly isPicked: boolean;
  readonly picks: number;
  readonly isHeld: boolean;
}) {
  const still = useReducedMotion() ?? false;
  const { host, size, hasFonts } = useSize();
  const world = useRef<HTMLDivElement>(null);
  const show = useRef<(frame: Frame) => void>(() => {});
  const [mover] = useState(() => createMover((frame) => show.current(frame)));
  const all = useMemo(() => everyTopic(root), [root]);
  const now = story[at];
  const before = story[at - 1];
  const held = useRef(isHeld);
  useLayoutEffect(() => {
    held.current = isHeld;
  }, [isHeld]);
  const shown = useRef<{ show: unknown; sight: Sight } | undefined>(undefined);

  useLayoutEffect(() => {
    const element = world.current;
    if (!size || !element || size.width === 0) return;
    const scene = {
      world: element,
      blocks: blocksIn(element, all),
      stage: size,
      measures: measuresFor(size),
    };
    show.current = (frame) => draw(scene, frame);
  }, [all, size, hasFonts]);

  useLayoutEffect(() => {
    if (!size || !now || size.width === 0) return;
    const sight = sightOn(now);
    const was = shown.current;
    const isNewFrame = was?.show !== show.current;
    const isSame = was !== undefined && isSameSight(was.sight, sight);
    shown.current = { show: show.current, sight };
    const frameOn = (moment: Moment) =>
      frameFor(root, moment, size, measuresFor(size));
    if (isNewFrame || still || (isPicked && !before)) mover.cut(frameOn(now));
    else if (isPicked && before) {
      mover.cut(frameOn(before));
      mover.move(frameOn(now));
    } else if (!isSame) mover.move(frameOn(now), held.current);
    if ((isPicked || still) && !isNewFrame && !isSame)
      world.current?.parentElement?.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: 700,
        easing: 'ease-out',
      });
  }, [mover, now, before, size, hasFonts, root, isPicked, still]);

  useEffect(() => () => mover.stop(), [mover]);

  return (
    <div
      ref={host}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 overflow-hidden mask-[linear-gradient(transparent,#000_1.25rem,#000_calc(100%-1.25rem),transparent)]"
    >
      <div ref={world} className="absolute top-0 left-0 origin-top-left">
        <svg className="absolute size-px overflow-visible">
          {all.map(
            (one) =>
              one.above &&
              !one.isNested && (
                <path
                  key={one.id}
                  data-wire={one.id}
                  fill="none"
                  stroke="var(--line)"
                  strokeWidth="3.5"
                  strokeLinecap="round"
                  opacity={0}
                />
              ),
          )}
        </svg>
        {all.map((one) => (
          <TopicBlock
            key={one.id}
            one={one}
            picks={picks}
            isOnStage={
              now?.topic === one ||
              (now?.topic.isNested === true && now.topic.above === one)
            }
            cues={cuesReached(story, at, word, one)}
            isLit={now !== undefined && isLit(root, now, word, one)}
          />
        ))}
      </div>
    </div>
  );
}
