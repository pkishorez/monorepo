import { useLayoutEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { cn } from '@kestack/web-platform/ui/foundations';

interface Crumb {
  readonly label: string;
  readonly onClick: () => void;
}

const PART =
  'inline-flex min-h-11 shrink-0 items-center rounded-control px-2 whitespace-nowrap outline-none focus-visible:outline-2 focus-visible:outline-ring';

const ROW =
  '-ml-2 flex min-w-0 items-center text-label font-normal text-muted-foreground';

const foldedFor = (widths: ReadonlyArray<number>, room: number) => {
  const more = widths.at(-1) ?? 0;
  const parts = widths.slice(0, -1);
  let left = parts.reduce((sum, width) => sum + width, 0);
  if (left <= room) return 0;
  left += more;
  for (let folded = 1; folded < parts.length - 1; folded++) {
    left -= parts[folded] ?? 0;
    if (left <= room) return folded;
  }
  return Math.max(parts.length - 2, 0);
};

export function Crumbs({
  parts,
  label,
}: {
  readonly parts: ReadonlyArray<Crumb>;
  readonly label: string;
}) {
  const nav = useRef<HTMLElement>(null);
  const ruler = useRef<HTMLOListElement>(null);
  const [folded, setFolded] = useState(0);
  const labels = parts.map((part) => part.label).join('/');

  useLayoutEffect(() => {
    const room = nav.current;
    const list = ruler.current;
    if (room === null || list === null) return;
    const fit = () =>
      setFolded(
        foldedFor(
          [...list.children].map((part) => part.getBoundingClientRect().width),
          room.clientWidth,
        ),
      );
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(room);
    watch.observe(list);
    return () => watch.disconnect();
  }, [labels]);

  const first = parts[0];
  const up = parts[folded];
  const shown = parts.slice(folded + 1);
  return (
    <nav ref={nav} aria-label={label} className="relative min-w-0">
      <div
        aria-hidden
        className="invisible absolute inset-x-0 h-0 overflow-hidden"
      >
        <ol ref={ruler} className={cn(ROW, 'w-max')}>
          {parts.map((part, at) => (
            <Part key={at} last={at === parts.length - 1}>
              <span className={PART}>{part.label}</span>
            </Part>
          ))}
          <Part last={false}>
            <span className={PART}>…</span>
          </Part>
        </ol>
      </div>
      <ol className={ROW}>
        {first !== undefined && parts.length > 1 && (
          <Part last={false}>
            <button
              type="button"
              className={cn(PART, 'hover:text-foreground')}
              onClick={first.onClick}
            >
              {first.label}
            </button>
          </Part>
        )}
        {folded > 0 && up !== undefined && (
          <Part last={false}>
            <button
              type="button"
              aria-label={`Up to ${up.label}`}
              className={cn(PART, 'hover:text-foreground')}
              onClick={up.onClick}
            >
              …
            </button>
          </Part>
        )}
        {(parts.length > 1 ? shown : parts).map((part, at, all) => {
          const last = at === all.length - 1;
          return (
            <Part key={part.label + at} last={last}>
              {last ? (
                <span
                  aria-current="page"
                  className={cn(PART, 'min-w-0 shrink text-foreground')}
                >
                  <span className="truncate">{part.label}</span>
                </span>
              ) : (
                <button
                  type="button"
                  className={cn(PART, 'hover:text-foreground')}
                  onClick={part.onClick}
                >
                  {part.label}
                </button>
              )}
            </Part>
          );
        })}
      </ol>
    </nav>
  );
}

function Part({
  last,
  children,
}: {
  readonly last: boolean;
  readonly children: ReactNode;
}) {
  return (
    <li className={cn('flex items-center', last ? 'min-w-0' : 'shrink-0')}>
      {children}
      {!last && <span aria-hidden>/</span>}
    </li>
  );
}
