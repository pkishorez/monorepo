import { cn } from '../../foundations/index.ts';

const REST =
  'relative rounded-card transition-[scale,background-color] duration-200 ease-out select-none [-webkit-tap-highlight-color:transparent]';

const HOLDING = cn(
  'data-holding:not-data-open:bg-foreground/8 data-holding:not-data-open:delay-100',
  'data-holding:not-data-open:duration-[calc(var(--hold-delay)-100ms)] data-holding:not-data-open:ease-linear',
  'motion-safe:data-holding:not-data-open:scale-96',
);

const OPEN =
  'data-open:z-lifted data-open:bg-[color-mix(in_oklab,var(--background),var(--foreground)_8%)]';

export const AREA_CLASS = cn(REST, HOLDING, OPEN);
