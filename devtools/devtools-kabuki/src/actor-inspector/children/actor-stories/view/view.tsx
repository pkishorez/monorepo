import { ChevronRightIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { cn } from '@kestack/web-platform/ui-deprecated/components/utils';
import { lastOf, rowsOf } from '../logic/shared/index.ts';
import type { Row, StoriesShape } from '../logic/shared/index.ts';
import { MarkIcon } from './mark.tsx';
import { SoFar } from './so-far.tsx';

type BodyProps = ViewPropsOf<typeof StoriesShape>;

const indentOf = (depth: number) => `calc(8px + ${depth} * var(--step))`;

function Guides({ depth }: { readonly depth: number }) {
  return Array.from({ length: depth }, (_, at) => (
    <span
      key={at}
      aria-hidden
      style={{ left: `calc(${indentOf(at)} + var(--fold) / 2)` }}
      className="pointer-events-none absolute inset-y-0 w-px bg-border/60"
    />
  ));
}

function Fold({
  row,
  onToggle,
}: {
  readonly row: Row;
  readonly onToggle: () => void;
}) {
  if (row.next === 0)
    return <span aria-hidden className="w-(--fold) shrink-0" />;
  return (
    <button
      type="button"
      aria-expanded={row.open}
      aria-label={`${row.open ? 'Hide' : 'Show'} what may follow: ${row.next}`}
      onClick={onToggle}
      className="flex w-(--fold) shrink-0 touch-manipulation items-center justify-center self-stretch rounded-sm text-muted-foreground outline-none transition-colors duration-150 ease-out hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset motion-reduce:transition-none"
    >
      <ChevronRightIcon
        aria-hidden
        className={cn(
          'size-3.5 transition-transform duration-200 ease-out motion-reduce:transition-none',
          row.open && 'rotate-90',
        )}
      />
    </button>
  );
}

export function Body(self: BodyProps) {
  const { model, send } = self;
  const last = lastOf(self);
  const busy = model.playing !== null;
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {last && (
        <SoFar
          last={last}
          detailed={model.detailed}
          onDetailed={(on) => send({ _tag: 'Detailed', on })}
        />
      )}
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-[calc(var(--dock-reserve,0px)+0.75rem)]">
        <ul
          aria-label="Stories"
          aria-busy={busy}
          className="flex flex-col py-1 [--fold:24px] [--step:16px] touch:[--fold:40px] touch:[--step:24px]"
        >
          {rowsOf(self).map((row) => (
            <li
              key={row.id}
              className={cn(
                'relative',
                row.depth === 0 && 'border-t border-border/50 first:border-t-0',
              )}
            >
              <Guides depth={row.depth} />
              <div
                style={{ paddingLeft: indentOf(row.depth) }}
                className={cn(
                  'relative flex min-h-8 items-stretch touch:min-h-11',
                  row.last && 'bg-muted/60',
                )}
              >
                <Fold
                  row={row}
                  onToggle={() => send({ _tag: 'Toggled', id: row.id })}
                />
                <button
                  type="button"
                  title={row.sentence}
                  aria-current={row.last ? 'true' : undefined}
                  aria-disabled={busy || undefined}
                  onClick={() => send({ _tag: 'Chosen', id: row.id })}
                  className={cn(
                    'group flex min-w-0 flex-1 touch-manipulation items-center gap-2 pr-3 text-left text-[13px] leading-5 outline-none transition-colors duration-150 ease-out hover:bg-muted/40 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset active:bg-muted/60 aria-disabled:cursor-default aria-disabled:hover:bg-transparent motion-reduce:transition-none',
                    row.depth === 0
                      ? 'font-medium text-foreground'
                      : 'text-foreground/80',
                    row.last && 'text-foreground',
                  )}
                >
                  <span className="min-w-0 flex-1 overflow-x-auto overscroll-x-contain whitespace-nowrap [mask-image:linear-gradient(to_right,black_calc(100%-16px),transparent)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                    <span className="inline-block py-1.5 pr-4">{row.name}</span>
                  </span>
                  <MarkIcon mark={row.mark} />
                </button>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
