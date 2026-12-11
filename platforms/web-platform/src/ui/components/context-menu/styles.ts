import { cn } from '../../foundations/index.ts';

/*
 * Every class ContextMenu draws with. UI SDK marks the area while a finger
 * holds it (`data-holding`), says how long a hold takes (`--hold-delay`),
 * and marks it while its menu is open (`data-open`). A mouse never holds,
 * so it sees only the last.
 */

const REST =
  'rounded-xl transition-[scale,background-color] duration-200 ease-out select-none [-webkit-tap-highlight-color:transparent]';

/**
 * While a finger holds: nothing for 100ms, so a scroll or a tap never
 * flashes it, then it darkens and sinks at a steady pace until the menu
 * opens, which tells the finger that holding on does something. Let go
 * early, it comes back on the quick timing above.
 */
const HOLDING = cn(
  'data-holding:not-data-open:bg-foreground/8 data-holding:not-data-open:delay-100',
  'data-holding:not-data-open:duration-[calc(var(--hold-delay)-100ms)] data-holding:not-data-open:ease-linear',
  'motion-safe:data-holding:not-data-open:scale-96',
);

/** While its menu is open it stays marked, so it is clear whose menu it is. */
const OPEN = 'data-open:bg-foreground/8';

export const AREA_CLASS = cn(REST, HOLDING, OPEN);
