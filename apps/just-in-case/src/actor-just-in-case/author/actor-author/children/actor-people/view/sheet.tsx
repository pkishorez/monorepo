import { useRef, useState, type CSSProperties, type ReactNode } from 'react';

const SWIPE = 24;

const PEEK = { '--peek': '44%' } as CSSProperties;

export function Sheet({
  summary,
  open,
  onOpen,
  children,
}: {
  readonly summary: string;
  readonly open: boolean;
  readonly onOpen: (open: boolean) => void;
  readonly children: ReactNode;
}) {
  const start = useRef<number | null>(null);
  const [swiped, setSwiped] = useState(false);
  return (
    <section
      aria-label="People"
      style={PEEK}
      data-open={open || undefined}
      className="absolute inset-x-0 bottom-0 z-10 flex h-[88%] translate-y-[calc(100%-var(--peek))] flex-col rounded-t-2xl bg-background shadow-[0_-1px_0_var(--border),0_-12px_32px_-12px_oklch(0_0_0/0.22)] transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none data-open:translate-y-0"
    >
      <button
        type="button"
        aria-expanded={open}
        className="flex shrink-0 touch-none flex-col items-center gap-2 pt-2 pb-1 outline-none select-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring"
        onPointerDown={(event) => {
          start.current = event.clientY;
          setSwiped(false);
        }}
        onPointerMove={(event) => {
          if (start.current === null) return;
          const moved = event.clientY - start.current;
          if (Math.abs(moved) < SWIPE) return;
          start.current = null;
          setSwiped(true);
          onOpen(moved < 0);
        }}
        onPointerUp={() => {
          start.current = null;
        }}
        onClick={() => {
          if (!swiped) onOpen(!open);
          setSwiped(false);
        }}
      >
        <span aria-hidden className="h-1 w-9 rounded-full bg-foreground/20" />
        <span className="sr-only">
          {open ? 'Show more of the map' : 'Show the whole list'}
        </span>
        <span aria-hidden className="text-caption text-muted-foreground">
          {summary}
        </span>
      </button>
      <div
        className={`min-h-0 flex-1 overscroll-contain px-4 pt-2 pb-[calc(1.5rem+env(safe-area-inset-bottom))] ${open ? 'overflow-y-auto' : 'overflow-hidden'}`}
      >
        {children}
      </div>
    </section>
  );
}
