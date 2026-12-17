import { List } from '@kestack/web-platform/ui/blocks/list';
import { Button } from '@kestack/web-platform/ui/components/button';
import { DialogActions } from '@kestack/web-platform/ui/components/dialog';
import type { Change } from '../../../logic/shared/index.ts';
import type { Adding } from '../logic/shared/index.ts';
import {
  INSET_LIST_CLASS,
  PermissionList,
  Sheet,
} from '../../../view/shared/index.ts';
import { AddRow } from './add-row.tsx';
import { useKept } from './use-kept.ts';

export function AddSheet({
  adding,
  onAdd,
  onAllow,
  onRefuse,
  onRetry,
  onDismiss,
  onLeave,
}: {
  readonly adding: Adding | null;
  readonly onAdd: (computer: string, plugin: string) => void;
  readonly onAllow: () => void;
  readonly onRefuse: () => void;
  readonly onRetry: (change: Change) => void;
  readonly onDismiss: (id: string) => void;
  readonly onLeave: () => void;
}) {
  const kept = useKept(adding);
  if (kept === null) return null;
  const { computer, rows, asking } = kept;
  const opened = {
    open: adding !== null,
    onOpenChange: (open: boolean) => !open && onLeave(),
  };
  if (asking !== null)
    return (
      <Sheet
        opened={opened}
        title={`Add ${asking.title} to ${computer.name}?`}
        description={`What ${asking.title} may do there:`}
      >
        <div className="py-2">
          <PermissionList permissions={asking.permissions} />
        </div>
        <DialogActions>
          <Button variant="secondary" onClick={onRefuse}>
            Cancel
          </Button>
          <Button onClick={onAllow}>Add</Button>
        </DialogActions>
      </Sheet>
    );
  return (
    <Sheet
      opened={opened}
      title="Add an app"
      description={`To ${computer.name}`}
    >
      {rows.length === 0 ? (
        <p className="text-body text-muted-foreground">
          Every app is on this Computer.
        </p>
      ) : (
        <List
          className={INSET_LIST_CLASS}
          aria-label={`Apps to add to ${computer.name}`}
        >
          {rows.map((row) => (
            <AddRow
              key={row.plugin}
              row={row}
              onAdd={(plugin) => onAdd(computer.id, plugin)}
              onRetry={onRetry}
              onDismiss={onDismiss}
            />
          ))}
        </List>
      )}
      <p className="text-caption text-pretty text-muted-foreground">
        Your own app:{' '}
        <code className="font-mono text-foreground select-text [font-variant-ligatures:none]">
          ke-connect add ./local-&lt;name&gt;
        </code>
      </p>
    </Sheet>
  );
}
