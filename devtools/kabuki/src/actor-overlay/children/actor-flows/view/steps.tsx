import { cn } from '@kestack/web-platform/ui/foundations';
import type { PartRow } from '../shape.ts';
import { Marker } from './marker.tsx';
import { PRESS } from './press.ts';

export function Steps({
  rows,
  onSeek,
}: {
  readonly rows: ReadonlyArray<PartRow>;
  readonly onSeek: (to: number) => void;
}) {
  return (
    <ol aria-label="Steps" className="flex flex-col px-2">
      {rows.map(({ name, about, mark }, index) => (
        <li key={index} className="flex">
          <button
            type="button"
            aria-label={name}
            title="Play from here"
            onClick={() => onSeek(index)}
            className={cn(
              'flex min-h-11 min-w-0 flex-1 items-start gap-3 rounded-inset px-2 py-2.5 text-left pointer-fine:min-h-9 pointer-fine:py-1.5',
              PRESS,
            )}
          >
            <Marker mark={mark} number={index + 1} />
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="text-control text-pretty">{name}</span>
              {about !== null && (
                <span className="text-caption text-pretty text-muted-foreground">
                  {about}
                </span>
              )}
            </span>
          </button>
        </li>
      ))}
    </ol>
  );
}
