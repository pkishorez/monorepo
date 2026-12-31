import { PlusIcon } from 'lucide-react';
import { cn } from '@kestack/web-platform/ui/foundations';
import type { ChoiceRow } from '../shape.ts';
import { PRESS } from './press.ts';

export function Choices({
  title,
  choices,
  isBusy,
  onPick,
}: {
  readonly title: string;
  readonly choices: ReadonlyArray<ChoiceRow>;
  readonly isBusy: boolean;
  readonly onPick: (id: string) => void;
}) {
  if (choices.length === 0) return null;
  return (
    <section aria-label={title} className="flex flex-col gap-1.5">
      <h3 className="px-4 text-caption text-muted-foreground">{title}</h3>
      <ul className="flex flex-col px-1">
        {choices.map(({ id, name, length }) => (
          <li key={id} className="flex">
            <button
              type="button"
              aria-label={name}
              disabled={isBusy}
              onClick={() => onPick(id)}
              className={cn(
                'flex min-h-11 min-w-0 flex-1 items-center gap-4 rounded-inset px-3 py-2 text-left disabled:opacity-50 pointer-fine:min-h-9 pointer-fine:py-1.5',
                PRESS,
              )}
            >
              <span
                aria-hidden
                className="grid size-5 shrink-0 place-items-center rounded-full border border-dashed border-foreground/25 text-muted-foreground"
              >
                <PlusIcon className="size-3" />
              </span>
              <span className="min-w-0 flex-1 text-control text-pretty">
                {name}
              </span>
              {length !== null && (
                <span className="shrink-0 text-caption text-muted-foreground tabular-nums">
                  {length}
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
