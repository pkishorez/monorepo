import { MicIcon, PauseIcon, PlayIcon } from 'lucide-react';
import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  useReducedMotion,
  type MotionValue,
} from 'motion/react';
import { memo, useEffect, useRef, type ReactNode } from 'react';
import { Pressable } from '@kestack/web-platform/ui/components/button';
import type { Marker } from '../../../../plugins/audio-recorder/index.ts';
import type { Wave } from '../../../pages/index.ts';
import { Theme } from '../shared/index.ts';
import {
  LAG_MS,
  MARGIN,
  barsBetween,
  look,
  paint,
  type Bars,
  type Look,
} from './field.ts';
import { FOCUS } from './motion.ts';
import { Swap } from './swap.tsx';

export type Phase =
  | 'ready'
  | 'starting'
  | 'recording'
  | 'paused'
  | 'saving'
  | 'saved';

const ROOM = 20;
const TOLD_EVERY_MS = 250;
const INSETS: Record<Phase, { left: number; right: number }> = {
  ready: { left: ROOM, right: 128 },
  starting: { left: ROOM, right: ROOM },
  recording: { left: 64, right: 104 },
  paused: { left: 64, right: 104 },
  saving: { left: ROOM, right: ROOM },
  saved: { left: 64, right: 64 },
};

interface FieldProps {
  phase: Phase;
  transcribing: boolean;
  time: MotionValue<number>;
  duration: number;
  wave: Wave;
  peaks: readonly number[];
  markers: readonly Marker[];
  selected: string | null;
}

const Field = memo(function Field(props: FieldProps) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const latest = useRef(props);
  const drawn = useRef<Look | null>(null);
  const wake = useRef(() => {});
  const reduced = useReducedMotion();
  const { theme } = Theme.useTheme();
  useEffect(() => {
    latest.current = props;
    wake.current();
  });
  useEffect(() => {
    drawn.current = null;
    wake.current();
  }, [theme]);
  useMotionValueEvent(props.time, 'change', () => wake.current());
  useEffect(() => {
    const el = canvas.current!;
    const pen = el.getContext('2d')!;
    const eased = new Map<string, number>();
    let size = { width: 0, height: 0 };
    let bars: Bars = { first: 0, left: 0, right: 0, heights: [] };
    let measured: readonly number[] | undefined;
    let frame = 0;
    let before = 0;
    let clock = 0;
    let head = Math.max(0, latest.current.duration - LAG_MS);
    const draw = (now: number) => {
      frame = 0;
      const p = latest.current;
      const { width, height } = size;
      if (!width) return;
      if (!drawn.current) {
        const { color, stroke } = getComputedStyle(el);
        drawn.current = look(color, stroke, devicePixelRatio);
      }
      if (measured !== p.peaks) {
        measured = p.peaks;
        bars = barsBetween(
          p.peaks,
          width,
          INSETS.saved.left + MARGIN,
          width - INSETS.saved.right - MARGIN,
        );
      }
      const passed = before ? Math.min(64, now - before) : 16;
      let moving = false;
      const ease = (name: string, goal: number, ms: number, near = 0.004) => {
        const was = eased.get(name) ?? goal;
        const next = was + (goal - was) * (1 - Math.exp(-passed / ms));
        const done = Math.abs(goal - next) < near;
        eased.set(name, done ? goal : next);
        moving ||= !done;
        return done ? goal : next;
      };
      const busy = p.phase === 'starting' || p.phase === 'saving';
      const recording = p.phase === 'recording';
      const waiting = busy || (p.phase === 'saved' && p.transcribing);
      const target = Math.max(0, p.duration - LAG_MS);
      if (recording) head += passed;
      head += (target - head) * (1 - Math.exp(-passed / 200));
      if (!reduced) clock += passed;
      const { left, right } = INSETS[p.phase];
      paint(
        pen,
        {
          width,
          height,
          clock,
          head,
          left: ease('left', left, 85, 0.2),
          right: width - ease('right', right, 85, 0.2),
          hearing: ease('hearing', recording ? 1 : 0, 110),
          saved: ease('saved', p.phase === 'saved' ? 1 : 0, 170),
          working: ease('working', waiting ? 1 : 0, 130),
          at: p.time.get(),
          duration: p.duration,
          wave: p.wave,
          loudest: ease('loudest', Math.max(0, ...p.wave.peaks), 350),
          bars,
          bands: p.markers.map((m) => ({
            from: m.atMs,
            to: m.endMs,
            glow: ease(m.id, !p.selected || p.selected === m.id ? 1 : 0.35, 90),
          })),
        },
        drawn.current,
      );
      moving ||= recording || (waiting && !reduced);
      before = moving ? now : 0;
      if (moving) wake.current();
    };
    wake.current = () => {
      frame ||= requestAnimationFrame(draw);
    };
    const resized = new ResizeObserver(([entry]) => {
      size = entry!.contentRect;
      el.width = Math.round(size.width * devicePixelRatio);
      el.height = Math.round(size.height * devicePixelRatio);
      measured = undefined;
      if (drawn.current?.dots !== devicePixelRatio) drawn.current = null;
      cancelAnimationFrame(frame);
      draw(performance.now());
    });
    resized.observe(el);
    return () => {
      resized.disconnect();
      cancelAnimationFrame(frame);
      wake.current = () => {};
    };
  }, [reduced]);
  return (
    <canvas
      ref={canvas}
      aria-hidden
      className="absolute inset-0 size-full stroke-amber-500 text-foreground"
    />
  );
});

function Control({
  side,
  label,
  onPress,
  children,
  wide = false,
}: {
  side: 'left' | 'right';
  label: string;
  onPress: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <motion.div
      {...FOCUS}
      className={`absolute inset-y-2 ${side === 'left' ? 'left-2' : 'right-2'}`}
    >
      <Pressable
        aria-label={label}
        onClick={onPress}
        className={`flex h-12 items-center justify-center gap-2 rounded-full bg-foreground/10 text-[17px] font-medium ${wide ? 'px-5' : 'w-12'}`}
      >
        {children}
      </Pressable>
    </motion.div>
  );
}

const Seek = memo(function Seek({
  time,
  duration,
  seek,
}: {
  time: MotionValue<number>;
  duration: number;
  seek: (ms: number) => void;
}) {
  const slider = useRef<HTMLInputElement>(null);
  useMotionValueEvent(time, 'change', (ms) => {
    const input = slider.current;
    if (input && Math.abs(input.valueAsNumber - ms) >= TOLD_EVERY_MS)
      input.valueAsNumber = ms;
  });
  return (
    <input
      ref={slider}
      aria-label="Seek recording"
      type="range"
      className="absolute inset-y-0 cursor-pointer opacity-0"
      style={{
        left: INSETS.saved.left + MARGIN,
        width: `calc(100% - ${INSETS.saved.left + INSETS.saved.right + 2 * MARGIN}px)`,
      }}
      min={0}
      max={duration}
      step={1}
      defaultValue={time.get()}
      onChange={(e) => seek(e.target.valueAsNumber)}
    />
  );
});

const Controls = memo(function Controls({
  phase,
  playing,
  record,
  finish,
  hold,
  play,
}: Actions & { phase: Phase; playing: boolean }) {
  const live = phase === 'recording' || phase === 'paused';
  const on = phase === 'recording' || playing;
  return (
    <AnimatePresence initial={false}>
      {(live || phase === 'saved') && (
        <Control
          key="hold"
          side="left"
          label={on ? 'Pause' : live ? 'Resume' : 'Play'}
          onPress={live ? hold : play}
        >
          <Swap name={on ? 'pause' : live ? 'resume' : 'play'}>
            {on ? (
              <PauseIcon size={20} fill="currentColor" strokeWidth={0} />
            ) : live ? (
              <MicIcon size={20} />
            ) : (
              <PlayIcon size={20} fill="currentColor" strokeWidth={0} />
            )}
          </Swap>
        </Control>
      )}
      {phase === 'ready' && (
        <Control key="record" side="right" label="Record" onPress={record} wide>
          <MicIcon size={18} />
          Record
        </Control>
      )}
      {live && (
        <Control key="done" side="right" label="Done" onPress={finish} wide>
          Done
        </Control>
      )}
      {phase === 'saved' && (
        <Control key="again" side="right" label="Record again" onPress={record}>
          <MicIcon size={20} />
        </Control>
      )}
    </AnimatePresence>
  );
});

interface Actions {
  record: () => void;
  finish: () => void;
  hold: () => void;
  play: () => void;
}

export function VoiceBar({
  playing,
  seek,
  record,
  finish,
  hold,
  play,
  ...field
}: FieldProps & Actions & { playing: boolean; seek: (ms: number) => void }) {
  const { phase, time, duration } = field;
  return (
    <div className="relative h-16 rounded-full bg-foreground/5 ring-1 ring-foreground/5 ring-inset">
      <Field {...field} />
      {phase === 'saved' && duration > 0 && (
        <Seek time={time} duration={duration} seek={seek} />
      )}
      <Controls
        phase={phase}
        playing={playing}
        record={record}
        finish={finish}
        hold={hold}
        play={play}
      />
    </div>
  );
}
