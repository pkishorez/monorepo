/*
 * How a message and the composer draw. Tailwind needs every class written
 * out, so each lives here whole.
 */

/**
 * What the person said: a soft bubble at the end of the line, never
 * wider than 80% or 36rem, its words kept as typed.
 */
export const USER_CLASS =
  'ml-auto w-fit max-w-[min(80%,36rem)] rounded-[2rem] bg-foreground/7 px-5 py-3 text-body text-pretty wrap-anywhere whitespace-pre-wrap @xl/transcript:px-7 @xl/transcript:py-5';

/** A reply: open text on the page, its parts 12px apart, at a reading measure. */
export const REPLY_CLASS = 'flex max-w-[44rem] min-w-0 flex-col gap-3';

/** The actions under a reply: a row whose first button sits on the text's edge. */
export const ACTIONS_CLASS = 'flex items-center gap-1';

/** The writing dots: a line of body text tall. */
export const WRITING_CLASS = 'flex h-6 items-center gap-1';
export const WRITING_DOT_CLASS =
  'size-1.5 rounded-full bg-muted-foreground motion-safe:animate-pulse';

/** How far apart the dots pulse, in ms. */
export const WRITING_STAGGER_MS = 160;

/**
 * The composer at a chat's foot: the page's color under it, fading over
 * the last of the transcript as it scrolls under, clear of a phone's home
 * bar. Its width is a container, so its column matches the transcript's.
 */
export const COMPOSER_CLASS =
  "relative shrink-0 bg-background pt-2 pb-[calc(0.5rem+var(--safe-bottom,env(safe-area-inset-bottom)))] @container/composer before:pointer-events-none before:absolute before:inset-x-0 before:bottom-full before:h-3 before:bg-linear-to-t before:from-background before:to-transparent before:content-['']";

/** The reading column, as the transcript's: the box, and the reason under it. */
export const COMPOSER_COLUMN_CLASS =
  'mx-auto flex w-full max-w-3xl flex-col gap-1.5 pr-[max(1rem,var(--safe-right,env(safe-area-inset-right)))] pl-[max(1rem,var(--safe-left,env(safe-area-inset-left)))] @3xl/composer:px-8';

/**
 * The box: a pill holding the editor and the button, its border the
 * ring's color while the editor has focus, muted while the composer is
 * off. With chips or attachments it stacks: what is attached, the editor,
 * then the chips and the button in a row. What the editor picks from
 * shows above it.
 */
export const BOX_CLASS =
  'relative flex rounded-3xl border border-input bg-background p-1.5 transition-[border-color] duration-150 ease-out focus-within:border-ring has-disabled:bg-muted/40';
export const BOX_ROW_CLASS = 'items-end gap-1';
export const BOX_STACK_CLASS = 'flex-col gap-1.5';

/** What is attached: a wrapping row over the editor. */
export const ATTACHMENTS_CLASS = 'flex flex-wrap gap-1.5 px-1.5 pt-1.5';

/** The editor's place: the room the button leaves. */
export const EDITOR_CLASS = 'flex min-w-0 flex-1 flex-col';

/** The chips and the button under the editor. */
export const FOOT_CLASS = 'flex items-end gap-1';
export const CHIPS_CLASS = 'flex min-w-0 flex-1 flex-wrap items-center gap-1';

/** Why the composer is off, under it. */
export const REASON_CLASS =
  'text-center text-caption text-pretty text-muted-foreground';

/**
 * The plain editor: a textarea with no box of its own (the composer is
 * the box), body text, growing with what is typed to 12rem, then
 * scrolling.
 */
export const TEXTAREA_CLASS =
  'max-h-48 min-h-control w-full resize-none bg-transparent px-3 py-2.5 text-body text-foreground outline-none [field-sizing:content] placeholder:text-muted-foreground disabled:cursor-not-allowed pointer-fine:px-2.5 pointer-fine:py-1.5';
