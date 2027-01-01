import { Checkbox } from '@kestack/web-platform/ui/components/checkbox';
import { cn } from '@kestack/web-platform/ui/foundations';
import type { Changed, ChangedRow } from '../shape.ts';
import { FlowLine } from './flow-line.tsx';
import { Fold } from './fold.tsx';
import { PRESS } from './press.ts';

function One({
  row,
  isBusy,
  onOpen,
  onTick,
}: {
  readonly row: ChangedRow;
  readonly isBusy: boolean;
  readonly onOpen: () => void;
  readonly onTick: (isSeen: boolean) => void;
}) {
  const { name, isSeen } = row;
  return (
    <li className="flex items-center">
      <label className="grid size-11 shrink-0 cursor-pointer place-items-center">
        <Checkbox
          aria-label={`Checked: ${name}`}
          checked={isSeen}
          onCheckedChange={(checked) => onTick(checked === true)}
        />
      </label>
      <button
        type="button"
        aria-label={`Changed: ${name}`}
        disabled={isBusy}
        onClick={onOpen}
        className={cn(
          'flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-inset py-2 pe-3 ps-1 text-left',
          PRESS,
        )}
      >
        <FlowLine row={row} isQuiet={isSeen} />
      </button>
    </li>
  );
}

export function ChangedFlows({
  changed: { groups, left, isOpen },
  isBusy,
  onFold,
  onOpen,
  onTick,
}: {
  readonly changed: Changed;
  readonly isBusy: boolean;
  readonly onFold: (isOpen: boolean) => void;
  readonly onOpen: (id: string) => void;
  readonly onTick: (id: string, isSeen: boolean) => void;
}) {
  return (
    <section
      aria-label="Changed"
      className="mx-2 flex flex-col rounded-surface bg-foreground/5"
    >
      <button
        type="button"
        aria-label="Changed"
        aria-expanded={isOpen}
        onClick={() => onFold(!isOpen)}
        className={cn(
          'flex min-h-11 items-center gap-2.5 rounded-surface px-4 text-left',
          PRESS,
        )}
      >
        <span
          aria-hidden
          className={cn(
            'size-2 shrink-0 rounded-full',
            left === 0 ? 'bg-foreground/25' : 'bg-primary',
          )}
        />
        <span className="flex-1 text-control font-medium">Changed</span>
        <span className="text-caption text-muted-foreground tabular-nums">
          {left === 0 ? 'All checked' : `${left} to check`}
        </span>
        <Fold isOpen={isOpen} />
      </button>
      {isOpen && (
        <div className="flex flex-col gap-2 pb-2">
          {groups.map(({ id, name, rows }) => (
            <section key={id} aria-label={name} className="flex flex-col">
              <h3 className="px-4 pt-1 text-caption text-muted-foreground">
                {name}
              </h3>
              <ul className="flex flex-col pe-1 ps-0.5">
                {rows.map((row) => (
                  <One
                    key={row.id}
                    row={row}
                    isBusy={isBusy}
                    onOpen={() => onOpen(row.id)}
                    onTick={(isSeen) => onTick(row.id, isSeen)}
                  />
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </section>
  );
}
