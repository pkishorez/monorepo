import { type PointerEvent, useRef, useState } from 'react';
import {
  ChevronUpIcon,
  PauseIcon,
  PlayIcon,
  RotateCcwIcon,
  RotateCwIcon,
} from 'lucide-react';
import { GestureZone, useGesture } from '@kestack/use-gesture';
import { Button, Pressable } from '@kestack/web-platform/ui/components/button';
import { AnimatePresence, motion } from 'motion/react';
import { ON_COLOUR, strong } from '../colours/index.ts';
import { useRoom, useTelling } from './player/index.ts';

export const SKIP = 5;
const A_CLICK = 4;

type Held = ReturnType<ReturnType<typeof useRoom>['player']['hold']>;

const useDrag = () => {
  const { player } = useRoom();
  const { hasBegun } = useTelling();
  const bar = useRef<HTMLDivElement>(null);
  const held = useRef<Held | undefined>(undefined);
  const mouse = useRef<number | undefined>(undefined);
  const follow = useRef(() => {});
  const wasDragged = useRef(false);

  const move = (dx: number) =>
    held.current?.moveBy(dx / (bar.current?.clientWidth || 1));
  const letGo = () => {
    follow.current();
    held.current?.letGo();
    held.current = undefined;
  };

  const { pointers } = useGesture({
    enabled: hasBegun,
    directions: ['left', 'right'],
    onDirection: () => {
      const [finger] = pointers.get().values();
      if (!finger || held.current) return;
      const start = finger.dx.get();
      held.current = player.hold();
      follow.current = finger.dx.on('change', (dx) => move(dx - start));
    },
    onEnd: (_, { preventClick }) => {
      if (!held.current) return;
      preventClick();
      letGo();
    },
  });

  const endMouse = () => {
    mouse.current = undefined;
    if (!held.current) return;
    wasDragged.current = true;
    letGo();
  };
  return {
    ref: bar,
    onPointerDown: (event: PointerEvent) => {
      wasDragged.current = false;
      if (event.pointerType !== 'mouse' || event.button !== 0) return;
      if (hasBegun) mouse.current = event.clientX;
    },
    onPointerMove: (event: PointerEvent) => {
      if (mouse.current === undefined) return;
      const dx = event.clientX - mouse.current;
      if (!held.current) {
        if (Math.abs(dx) < A_CLICK) return;
        bar.current?.setPointerCapture(event.pointerId);
        held.current = player.hold();
      }
      move(dx);
    },
    onPointerUp: endMouse,
    onPointerCancel: endMouse,
    onClickCapture: (event: { readonly stopPropagation: () => void }) => {
      if (wasDragged.current) event.stopPropagation();
      wasDragged.current = false;
    },
  };
};

function SkipButton({ by }: { readonly by: number }) {
  const { player } = useRoom();
  const { hasBegun } = useTelling();
  const Turn = by < 0 ? RotateCcwIcon : RotateCwIcon;
  return (
    <Button
      variant="ghost"
      size="icon"
      haptic="light"
      disabled={!hasBegun}
      aria-label={`${by < 0 ? 'Back' : 'Forward'} ${SKIP} seconds`}
      onClick={() => player.skip(by)}
      className="relative size-11 rounded-full [&_svg]:size-7"
    >
      <Turn aria-hidden strokeWidth={1.5} />
      <span
        aria-hidden
        className="absolute inset-0 grid place-items-center pt-px text-[0.625rem] font-bold"
      >
        {SKIP}
      </span>
    </Button>
  );
}

function PlayButton() {
  const { player } = useRoom();
  const { isPlaying, isOver, hasBegun } = useTelling();
  const label = !hasBegun
    ? 'Start'
    : isOver
      ? 'Play from the start'
      : isPlaying
        ? 'Pause'
        : 'Play';
  return (
    <Button
      size="icon"
      aria-label={label}
      onClick={player.toggle}
      className="relative size-12 rounded-full [&_svg]:size-5"
    >
      {isPlaying ? (
        <PauseIcon aria-hidden fill="currentColor" strokeWidth={0} />
      ) : (
        <PlayIcon
          aria-hidden
          fill="currentColor"
          strokeWidth={0}
          className="translate-x-px"
        />
      )}
    </Button>
  );
}

const ROLL = {
  enter: (way: number) => ({ y: `${way * 70}%`, opacity: 0 }),
  rest: { y: '0%', opacity: 1 },
  leave: (way: number) => ({ y: `${way * -70}%`, opacity: 0 }),
};

function RollingName({ name }: { readonly name: string }) {
  const { at, isHeld } = useTelling();
  const [shown, setShown] = useState({ name, at, way: 1 });
  if (shown.name !== name) setShown({ name, at, way: at < shown.at ? -1 : 1 });
  return (
    <span className="relative grid h-7 min-w-0 flex-1 items-center overflow-hidden text-left text-control font-semibold">
      <AnimatePresence initial={false} custom={shown.way}>
        <motion.span
          key={name}
          custom={shown.way}
          variants={ROLL}
          initial="enter"
          animate="rest"
          exit="leave"
          transition={{
            duration: isHeld ? 0.2 : 0.5,
            ease: [0.65, 0, 0.35, 1],
          }}
          className="col-start-1 row-start-1 truncate"
        >
          {name}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

interface MapButton {
  readonly map: string;
  readonly isMapOpen: boolean;
  readonly onMap: () => void;
}

function Controls({ map, isMapOpen, onMap }: MapButton) {
  const { root } = useRoom();
  const { story, at, share, isHeld, hasBegun, isOver } = useTelling();
  const topic = hasBegun && !isOver ? story[at]?.topic : undefined;
  const { name, colour } = (topic ?? root).topic;
  return (
    <div
      {...useDrag()}
      className="relative flex h-16 items-center gap-0.5 overflow-hidden rounded-[1.375rem] bg-foreground/5 px-2 select-none"
    >
      <div
        role="slider"
        tabIndex={0}
        aria-label="Lesson"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(share * 100)}
        aria-valuetext={name}
        className="absolute inset-0 cursor-ew-resize rounded-[inherit] -outline-offset-2"
      >
        <div
          className={`size-full origin-left bg-foreground/8 ${isHeld ? '' : 'transition-transform duration-300 ease-linear'}`}
          style={{ transform: `scaleX(${share})` }}
        />
      </div>
      <Pressable
        aria-expanded={isMapOpen}
        aria-controls={map}
        aria-label={`${name}. Map of topics`}
        onClick={onMap}
        className="relative mr-1 flex h-12 min-w-0 flex-1 items-center gap-2.5 rounded-surface px-2 [--press-weight:0.5] hover:bg-foreground/5"
      >
        <span
          aria-hidden
          className="grid size-6 shrink-0 place-items-center rounded-[7px] transition-colors duration-500 ease-in-out"
          style={{ background: strong(colour), color: ON_COLOUR }}
        >
          <ChevronUpIcon
            strokeWidth={2.5}
            className={`size-4 transition-transform duration-250 ease-out ${isMapOpen ? 'rotate-180' : ''}`}
          />
        </span>
        <RollingName name={name} />
      </Pressable>
      <SkipButton by={-SKIP} />
      <PlayButton />
      <SkipButton by={SKIP} />
    </div>
  );
}

export function Bar(button: MapButton) {
  return (
    <GestureZone className="relative z-sticky mx-auto w-full max-w-md shrink-0">
      <Controls {...button} />
    </GestureZone>
  );
}
