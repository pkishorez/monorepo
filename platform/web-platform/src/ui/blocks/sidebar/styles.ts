import { SINK } from '../../components/shared/index.ts';
import { cn } from '../../foundations/index.ts';

/** Where a sidebar stops being a drawer: Tailwind's `md`, 768px, or `lg`, 1024px; or `none`, a drawer at every width. */
export type SidebarBreakpoint = 'md' | 'lg' | 'none';

export const WIDE = {
  md: '(min-width: 48rem)',
  lg: '(min-width: 64rem)',
  none: 'not all',
} as const satisfies Record<SidebarBreakpoint, string>;

export const SWIPES = {
  md: '(pointer: coarse) and (max-width: 47.98rem)',
  lg: '(pointer: coarse) and (max-width: 63.98rem)',
  none: '(pointer: coarse)',
} as const satisfies Record<SidebarBreakpoint, string>;

export const NARROW_ONLY = {
  md: 'md:hidden',
  lg: 'lg:hidden',
  none: '',
} as const satisfies Record<SidebarBreakpoint, string>;

export const SCRIM_CLASS =
  'fixed inset-0 z-overlay bg-transparent bg-[linear-gradient(light-dark(oklch(0_0_0/0.45),oklch(0_0_0/0.7)),light-dark(oklch(0_0_0/0.45),oklch(0_0_0/0.7)))]';

const ROOM_SURFACE = '[--sidebar-room:var(--color-background)]';

export const DRAWER_CLASS =
  'fixed inset-y-0 left-0 z-overlay flex w-[min(var(--sidebar-width),85vw)] flex-col border-r border-border [--drawer-surface:light-dark(var(--color-background),var(--color-card))] bg-(--drawer-surface) shadow-[16px_0_48px_-12px_rgb(0_0_0/0.45)] before:absolute before:inset-y-0 before:right-full before:w-10 before:bg-(--drawer-surface)';

export const COLUMN = {
  md: 'md:static md:z-auto md:w-auto md:bg-background md:shadow-none md:before:hidden md:after:hidden md:transform-none! md:opacity-100! md:visible!',
  lg: 'lg:static lg:z-auto lg:w-auto lg:bg-background lg:shadow-none lg:before:hidden lg:after:hidden lg:transform-none! lg:opacity-100! lg:visible!',
  none: '',
} as const satisfies Record<SidebarBreakpoint, string>;

export const DRAWER_ROOM_CLASS = `${ROOM_SURFACE} border-r-0 shadow-none bg-(--sidebar-room) before:bg-(--sidebar-room)`;

export const DRAWER_UNDER_CLASS =
  'z-auto! before:hidden after:absolute after:inset-y-0 after:left-full after:w-screen after:bg-(--sidebar-room)';

export const CONTENT_CLASS = `${ROOM_SURFACE} relative flex min-w-0 flex-col overflow-hidden bg-background`;

export const CONTENT_UNDER_CLASS =
  'z-sticky outline outline-transparent backface-hidden';

export const CONTENT_FLAT = {
  md: 'md:transform-none! md:rounded-none! md:shadow-none',
  lg: 'lg:transform-none! lg:rounded-none! lg:shadow-none',
  none: '',
} as const satisfies Record<SidebarBreakpoint, string>;

export const CONTENT_INNER_CLASS = 'flex min-h-0 flex-1 flex-col';

export const PAGE_DIM_CLASS =
  'absolute inset-0 z-overlay bg-transparent bg-[linear-gradient(light-dark(color-mix(in_oklch,var(--color-foreground)_6%,transparent),color-mix(in_oklch,var(--color-foreground)_9%,transparent)),light-dark(color-mix(in_oklch,var(--color-foreground)_6%,transparent),color-mix(in_oklch,var(--color-foreground)_9%,transparent)))]';

export const HEADING_CLASS = 'px-2';
export const TITLE_CLASS = 'block text-label font-semibold text-foreground';
export const PATH_CLASS =
  'mt-0.5 block truncate text-caption text-muted-foreground';

export const HEADER_CLASS =
  'box-content flex h-13 shrink-0 items-center gap-1 px-1 pt-[max(0.5rem,var(--safe-top))] md:pt-[max(1rem,var(--safe-top))]';
export const HEADER_TITLE_CLASS = 'min-w-0 flex-1 truncate pl-3 text-bar';
export const HEADER_END_CLASS = 'flex shrink-0 items-center';

export const RAIL_CLASS = 'relative mt-2.5 ml-2 border-l border-border';

export const BAR_CLASS =
  'pointer-events-none absolute top-0 -left-px w-0.5 rounded-full bg-foreground opacity-0 motion-reduce:transition-none!';

export const BAR_MOVE =
  'transform 250ms cubic-bezier(0.23, 1, 0.32, 1), height 250ms cubic-bezier(0.23, 1, 0.32, 1)';

export const GROUP_TITLE_CLASS =
  'pt-4 pr-2 pb-1 pl-4 text-caption font-semibold text-muted-foreground group-first-of-type/sidebar-group:pt-1.5';

export const LINK_CLASS = cn(
  SINK,
  'ml-1 flex min-h-item items-center rounded-control py-1 pr-2 pl-3 text-control text-muted-foreground hover:bg-foreground/5 aria-[current=page]:bg-foreground/8 aria-[current=page]:text-foreground focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring',
);
