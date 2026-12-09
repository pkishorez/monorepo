import { cn } from '@kestack/web-platform/ui/foundations';

export type LogoState = 'still' | 'busy' | 'offline';

export function Logo({ state }: { readonly state: LogoState }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 16 6"
      className={cn(
        'h-2.5 w-auto overflow-visible',
        state === 'offline' ? 'text-muted-foreground' : 'text-foreground',
      )}
      fill="currentColor"
    >
      <circle cx="3" cy="3" r="2.5" />
      <circle cx="13" cy="3" r="2.5" />
      {state !== 'offline' && (
        <rect
          x="5"
          y="2.25"
          width="6"
          height="1.5"
          className={cn(
            'origin-left [transform-box:fill-box]',
            state === 'busy' && 'animate-joining motion-reduce:animate-none',
          )}
        />
      )}
    </svg>
  );
}
