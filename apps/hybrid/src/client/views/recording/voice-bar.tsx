import { MicIcon, PauseIcon, PlayIcon } from 'lucide-react';
import {
  AnimatePresence,
  motion,
  useMotionValueEvent,
  type MotionValue,
} from 'motion/react';
import { memo, useRef, type ReactNode } from 'react';
import { Pressable } from '@kestack/web-platform/ui/components/button';
import {
  paintDots,
  soft,
  useVoiceCanvas,
} from '@kestack/web-platform/ui/blocks/voice-field';
import type { Mark, NoteNow } from '@kestack/plugin-voice';
import { MARGIN, barsBetween, paintBars, type Bars } from './bars.ts';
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
  wave: NoteNow['wave'];
  peaks: readonly number[];
  markers: readonly Mark[];
  selected: string | null;
}

const Field = memo(function Field({
  phase,
  transcribing,
  time,
  duration,
  wave,
  peaks,
  markers,
  selected,
}: FieldProps) {
  const isSaved = phase === 'saved';
  const isRecording = phase === 'recording';
  const isWaiting =
    phase === 'starting' || phase === 'saving' || (isSaved && transcribing);
  const measured = useRef<{
    peaks: readonly number[];
    width: number;
    bars: Bars;
  }>(null);
  const barsFor = (width: number) => {
    if (measured.current?.peaks !== peaks || measured.current.width !== width)
      measured.current = {
        peaks,
        width,
        bars: barsBetween(
          peaks,
          width,
          INSETS.saved.left + MARGIN,
          width - INSETS.saved.right - MARGIN,
        ),
      };
    return measured.current.bars;
  };
  const { canvas, wake } = useVoiceCanvas((frame) => {
    const { pen, width, height, look, clock, isStill, ease, follow } = frame;
    const insets = INSETS[phase];
    const saved = ease('saved', isSaved ? 1 : 0, 170);
    const place = {
      width,
      height,
      clock,
      left: ease('left', insets.left, 85, 0.2),
      right: width - ease('right', insets.right, 85, 0.2),
      working: ease('working', isWaiting ? 1 : 0, 130),
    };
    paintDots(
      pen,
      {
        ...place,
        head: follow(duration, isRecording),
        hearing: ease('hearing', isRecording ? 1 : 0, 110),
        shown: 1 - soft(saved * 1.6),
        wave,
        loudest: ease('loudest', Math.max(0, ...wave.peaks), 350),
      },
      look,
    );
    paintBars(pen, {
      ...place,
      saved,
      at: time.get(),
      duration,
      bars: barsFor(width),
      bands: markers.map((mark) => ({
        from: mark.atMs,
        to: mark.endMs,
        glow: ease(mark.id, !selected || selected === mark.id ? 1 : 0.35, 90),
      })),
      ink: look.ink,
      accent: getComputedStyle(pen.canvas).stroke,
      dots: look.dots,
    });
    return isRecording || (isWaiting && !isStill);
  });
  useMotionValueEvent(time, 'change', wake);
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
