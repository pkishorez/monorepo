import { cn } from '../../foundations/index.ts';

const REST =
  'rounded-card transition-[scale] duration-200 ease-out select-none [-webkit-tap-highlight-color:transparent]';

const HOLDING = cn(
  'data-holding:not-data-held:delay-100',
  'data-holding:not-data-held:duration-[calc(var(--hold-delay)-100ms)] data-holding:not-data-held:ease-linear',
  'motion-safe:data-holding:not-data-held:scale-96',
);

export const AREA_CLASS = cn(REST, HOLDING);
