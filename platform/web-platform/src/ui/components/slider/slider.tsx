import {
  SliderControl,
  SliderIndicator,
  Slider as Primitive,
  SliderThumb,
  SliderTrack,
} from '@ui-sdk/react/slider';
import type { ComponentProps } from 'react';
import { cn, feedback } from '../../foundations/index.ts';
import {
  CONTROL_CLASS,
  INDICATOR_CLASS,
  ROOT_CLASS,
  STOP_CLASS,
  THUMB_CLASS,
  TRACK_CLASS,
} from './styles.ts';

export type SliderProps = Omit<
  ComponentProps<typeof Primitive<number>>,
  'className' | 'children' | 'aria-label' | 'value' | 'orientation'
> & {
  /** Names it, for a screen reader: what it sets, such as "Thinking". */
  readonly 'aria-label': string;
  readonly value: number;
  /** Draws a dot at each step, for one of a few steps. */
  readonly hasStops?: boolean;
  /** Added last, so it wins over the slider's own classes. */
  readonly className?: string;
};

/**
 * One value along a line, dragged or pressed.
 *
 * Each new step is felt as it is reached. Give `format` when a step has a
 * name, so that a screen reader says it.
 */
export function Slider({
  'aria-label': label,
  value,
  min = 0,
  max = 100,
  step = 1,
  hasStops = false,
  className,
  ...props
}: SliderProps) {
  const stops = hasStops ? Math.round((max - min) / step) : 0;
  return (
    <Primitive<number>
      {...props}
      value={value}
      min={min}
      max={max}
      step={step}
      onValueChange={(next, details) => {
        feedback('change');
        props.onValueChange?.(next, details);
      }}
      className={cn(ROOT_CLASS, className)}
    >
      <SliderControl data-zone-gesture="disabled" className={CONTROL_CLASS}>
        <SliderTrack className={TRACK_CLASS}>
          <SliderIndicator className={INDICATOR_CLASS} />
          {stops > 0 &&
            Array.from({ length: stops + 1 }, (_, at) => (
              <span
                key={at}
                aria-hidden="true"
                data-passed={min + at * step < value ? '' : undefined}
                className={STOP_CLASS}
                style={{ left: `${(at / stops) * 100}%` }}
              />
            ))}
          <SliderThumb aria-label={label} className={THUMB_CLASS} />
        </SliderTrack>
      </SliderControl>
    </Primitive>
  );
}
