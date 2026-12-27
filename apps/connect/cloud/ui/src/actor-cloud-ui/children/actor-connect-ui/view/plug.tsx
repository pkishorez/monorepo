import { cn } from '@kestack/web-platform/ui/foundations';

const MOVES =
  'transition-[translate] duration-500 ease-out motion-reduce:transition-none';

const PRONGS =
  'transition-opacity duration-200 ease-out motion-reduce:transition-none';

export function Plug({ isJoined }: { readonly isJoined: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={cn(
        'overflow-visible',
        isJoined && 'motion-safe:animate-pulse',
      )}
    >
      <g
        className={cn(
          MOVES,
          isJoined
            ? 'translate-x-[2.5px] -translate-y-[2.5px] starting:translate-0'
            : 'starting:translate-x-[2.5px] starting:-translate-y-[2.5px]',
        )}
      >
        <path d="m2 22 3-3" />
        <path d="M6.3 20.3a2.4 2.4 0 0 0 3.4 0L12 18l-6-6-2.3 2.3a2.4 2.4 0 0 0 0 3.4Z" />
        <path
          d="M7.5 13.5 10 11M10.5 16.5 13 14"
          className={cn(
            PRONGS,
            isJoined ? 'opacity-0 starting:opacity-100' : 'starting:opacity-0',
          )}
        />
      </g>
      <g
        className={cn(
          MOVES,
          isJoined
            ? '-translate-x-[2.5px] translate-y-[2.5px] starting:translate-0'
            : 'starting:-translate-x-[2.5px] starting:translate-y-[2.5px]',
        )}
      >
        <path d="m19 5 3-3" />
        <path d="m12 6 6 6 2.3-2.3a2.4 2.4 0 0 0 0-3.4l-2.6-2.6a2.4 2.4 0 0 0-3.4 0Z" />
      </g>
    </svg>
  );
}
