import { Button } from '@kestack/web-platform/ui/components/button';
import { cn } from '@kestack/web-platform/ui/foundations';
import type { Change } from '../../../logic/shared/index.ts';
import type { ComputerRow } from '../logic/shared/index.ts';

export function Update({
  computer,
  onChange,
}: {
  readonly computer: ComputerRow;
  readonly onChange: (change: Change) => void;
}) {
  const { update } = computer;
  if (update === null) return null;
  return (
    <section
      aria-label={`Update ${computer.name}`}
      aria-busy={update.updating || undefined}
      className={cn(
        'flex items-center gap-3 rounded-lg py-1.5 pr-1.5 pl-3 ring-1',
        update.required
          ? 'bg-failed-surface ring-failed-border'
          : 'bg-muted ring-border',
      )}
    >
      <p className="min-w-0 flex-1 py-1 text-label text-pretty">
        <span
          className={update.required ? 'text-failed-foreground' : undefined}
        >
          {update.required ? 'Update required.' : 'Update available.'}
        </span>{' '}
        <span className="text-muted-foreground tabular-nums">
          {update.line}
        </span>
      </p>
      <Button
        variant={update.required ? 'primary' : 'secondary'}
        size="sm"
        disabled={update.updating || !computer.online}
        onClick={() => onChange({ _tag: 'Update', computer: computer.id })}
      >
        {update.updating ? 'Updating…' : 'Update'}
      </Button>
    </section>
  );
}
