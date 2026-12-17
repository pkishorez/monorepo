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
        'flex items-center gap-4 rounded-card p-4',
        update.required ? 'bg-failed-surface' : 'bg-foreground/[0.05]',
      )}
    >
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <p
          className={cn(
            'text-label',
            update.required && 'text-failed-foreground',
          )}
        >
          {update.required ? 'Update required' : 'Update available'}
        </p>
        <p className="text-caption text-pretty text-muted-foreground tabular-nums">
          {update.line}
        </p>
      </div>
      <Button
        variant="primary"
        size="sm"
        disabled={update.updating || !computer.online}
        onClick={() => onChange({ _tag: 'Update', computer: computer.id })}
      >
        {update.updating ? 'Updating…' : 'Update'}
      </Button>
    </section>
  );
}
