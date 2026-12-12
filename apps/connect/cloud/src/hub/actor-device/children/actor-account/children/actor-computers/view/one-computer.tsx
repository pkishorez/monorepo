import { List, ListSection } from '@kestack/web-platform/ui/blocks/list';
import { cn } from '@kestack/web-platform/ui/foundations';
import type { Change } from '../../../logic/shared/index.ts';
import type { AddRow as Add, ComputerRow } from '../logic/shared/index.ts';
import { Failure, INSET_LIST_CLASS } from '../../../view/shared/index.ts';
import { AddRow } from './add-row.tsx';
import { AppRow } from './app-row.tsx';
import { Outdated } from './outdated.tsx';

export function OneComputer({
  computer,
  adds,
  onChange,
  onDismiss,
}: {
  readonly computer: ComputerRow;
  readonly adds: ReadonlyArray<Add> | null;
  readonly onChange: (change: Change) => void;
  readonly onDismiss: (id: string) => void;
}) {
  const { apps, failure } = computer;
  const first = apps.length === 0;
  return (
    <div
      aria-busy={computer.removing || undefined}
      className={cn(
        'flex flex-col gap-3 transition-opacity duration-200 ease-out motion-reduce:transition-none',
        computer.removing && 'pointer-events-none opacity-50',
      )}
    >
      {failure !== null && (
        <Failure
          attempt={failure.attempt}
          reason={failure.reason}
          onRetry={() => onChange(failure.change)}
          onDismiss={() => onDismiss(failure.id)}
        />
      )}
      {computer.outdated && <Outdated />}
      {!first && (
        <ListSection title="Apps on this Computer" className="mt-2">
          <List
            className={INSET_LIST_CLASS}
            aria-label={`Apps on ${computer.name}`}
          >
            {apps.map((row) => (
              <AppRow
                key={row.plugin}
                row={row}
                computer={computer.name}
                usable={computer.usable}
                onChange={(change) =>
                  onChange({ ...change, computer: computer.id })
                }
                onRetry={onChange}
                onDismiss={onDismiss}
              />
            ))}
          </List>
        </ListSection>
      )}
      {adds !== null && adds.length > 0 && (
        <ListSection
          title={first ? 'Add your first app' : 'Add an app'}
          className={first ? 'mt-2' : 'mt-4'}
        >
          <List
            className={INSET_LIST_CLASS}
            aria-label={`Apps to add to ${computer.name}`}
          >
            {adds.map((row) => (
              <AddRow
                key={row.plugin}
                row={row}
                onAdd={(plugin) =>
                  onChange({
                    _tag: 'Install',
                    computer: computer.id,
                    plugin,
                    runner: 'process',
                  })
                }
                onRetry={onChange}
                onDismiss={onDismiss}
              />
            ))}
          </List>
        </ListSection>
      )}
      {adds !== null && adds.length === 0 && first && (
        <p className="pt-2 text-body text-muted-foreground">
          No apps to add yet.
        </p>
      )}
      <p className="pt-4 text-caption text-pretty text-muted-foreground">
        Your own app:{' '}
        <code className="font-mono text-foreground [font-variant-ligatures:none]">
          ke-connect add ./local-&lt;name&gt;
        </code>
      </p>
    </div>
  );
}
