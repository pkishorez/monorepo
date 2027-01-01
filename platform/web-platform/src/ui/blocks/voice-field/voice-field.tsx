import { cn } from '../../foundations/index.ts';
import { useVoiceCanvas } from './canvas.ts';
import { paintDots, type VoiceWave } from './dots.ts';

const SILENCE: VoiceWave = { from: 0, peaks: [] };

export interface VoiceFieldProps {
  /** How loud the last two seconds were, or `null` before anything is heard. */
  readonly wave: VoiceWave | null;
  /** How long the recording is, in ms, running on by itself between two updates. */
  readonly ms: number;
  /** Whether it follows a voice, or is a still line of dots. */
  readonly isHearing: boolean;
  /** Room kept free at each side, in px, such as for a button. */
  readonly left: number;
  readonly right: number;
  readonly className?: string;
}

/** A field of dots that moves with a voice, in the color of the text around it. */
export function VoiceField({
  wave,
  ms,
  isHearing,
  left,
  right,
  className,
}: VoiceFieldProps) {
  const { canvas } = useVoiceCanvas(
    ({ pen, width, height, look, clock, ease, follow }) => {
      const heard = wave ?? SILENCE;
      paintDots(
        pen,
        {
          width,
          height,
          clock,
          head: follow(ms, isHearing),
          left: ease('left', left, 85, 0.2),
          right: width - ease('right', right, 85, 0.2),
          hearing: ease('hearing', isHearing ? 1 : 0, 110),
          working: 0,
          shown: 1,
          wave: heard,
          loudest: ease('loudest', Math.max(0, ...heard.peaks), 350),
        },
        look,
      );
      return isHearing;
    },
  );
  return (
    <canvas
      ref={canvas}
      aria-hidden
      className={cn('absolute inset-0 size-full', className)}
    />
  );
}
