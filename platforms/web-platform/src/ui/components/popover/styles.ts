import { cn } from '../../foundations/index.ts';
import { POPUP } from '../../shared/index.ts';

/*
 * Every class Popover draws with. The panel is the layer every popup
 * shares, with room inside for words and controls where a menu has rows.
 * It is 288px wide, and narrower where the screen is.
 */

/**
 * What the trigger adds to whatever draws it, while its popover dims the
 * page: it lifts above the dim, beside what it opened.
 */
export const TRIGGER_LIFT_CLASS = 'relative data-open:z-lifted';

/** The panel, beside its trigger. */
export const CONTENT_CLASS = cn(
  POPUP,
  'w-72 max-w-(--available-width) gap-3 p-4',
  '[--surface:var(--popover)] [--surface-gutter:1rem] [--surface-pad:0.75rem] [--surface-top:-0.25rem]',
);

/** What the popover is: "Share this document". */
export const TITLE_CLASS = 'text-label';

/** More about it, under the title. */
export const DESCRIPTION_CLASS = 'text-caption text-muted-foreground';
