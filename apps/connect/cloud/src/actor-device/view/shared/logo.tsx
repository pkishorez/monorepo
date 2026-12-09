import { cn } from '@kestack/web-platform/ui/foundations';

export type LogoState = 'still' | 'busy' | 'offline';

function Mark({ state }: { readonly state: LogoState }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 16 6"
      className="h-[0.5em] w-auto overflow-visible"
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

export function Logo({
  state,
  size = 'screen',
}: {
  readonly state: LogoState;
  readonly size?: 'screen' | 'bar';
}) {
  const Tag = size === 'screen' ? 'h1' : 'span';
  return (
    <Tag
      className={cn(
        'flex items-center gap-[0.3em] font-bold',
        size === 'screen' ? 'text-screen' : 'text-bar',
        state === 'offline' && 'text-muted-foreground',
      )}
    >
      <Mark state={state} />
      connect
    </Tag>
  );
}
