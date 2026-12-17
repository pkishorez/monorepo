import { PlusIcon } from 'lucide-react';
import {
  List,
  ListItem,
  ROW_DATA,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { Button } from '@kestack/web-platform/ui/components/button';
import { cn } from '@kestack/web-platform/ui/foundations';
import type { Change } from '../../../logic/shared/index.ts';
import type { Section } from '../logic/shared/index.ts';
import {
  COLUMN_CLASS,
  ConfirmSheet,
  Failure,
  INSET_ITEM_CLASS,
  INSET_LIST_CLASS,
  StackPage,
  useOpened,
} from '../../../view/shared/index.ts';
import { AppRow } from './app-row.tsx';
import { Outdated } from './outdated.tsx';
import { RenameDialog } from './rename-dialog.tsx';
import { StandingLine } from './standing.tsx';
import { Update } from './update.tsx';

interface Acting {
  readonly onOpen: (plugin: string) => void;
  readonly onAdd: () => void;
  readonly onChange: (change: Change) => void;
  readonly onDismiss: (id: string) => void;
}

function Apps({
  section: { computer, addable },
  onOpen,
  onAdd,
}: { readonly section: Section } & Pick<Acting, 'onOpen' | 'onAdd'>) {
  if (computer.apps.length === 0)
    return (
      <div className="flex flex-col items-start gap-4 pt-2">
        <p className="text-body text-pretty text-muted-foreground">
          {addable
            ? 'No apps yet. Add one, and it opens on every device of yours.'
            : 'No apps to add yet.'}
        </p>
        {addable && <Button onClick={onAdd}>Add your first app</Button>}
      </div>
    );
  return (
    <List className={INSET_LIST_CLASS} aria-label={`Apps on ${computer.name}`}>
      {computer.apps.map((row) => (
        <AppRow key={row.plugin} row={row} onOpen={() => onOpen(row.plugin)} />
      ))}
      {addable && (
        <ListItem divider="glyph" className={INSET_ITEM_CLASS}>
          <button
            type="button"
            {...ROW_DATA}
            aria-label={`Add an app to ${computer.name}`}
            className={cn(rowClass({ lines: 2 }), 'text-muted-foreground')}
            onClick={onAdd}
          >
            <span
              data-list-lead
              className="grid size-9 shrink-0 place-items-center"
            >
              <PlusIcon aria-hidden className="size-5" />
            </span>
            <span className="text-control">Add an app</span>
          </button>
        </ListItem>
      )}
    </List>
  );
}

export function ComputerPage({
  section,
  onBack,
  onOpen,
  onAdd,
  onChange,
  onDismiss,
}: Acting & { readonly section: Section; readonly onBack: () => void }) {
  const { computer } = section;
  const { failure } = computer;
  const renaming = useOpened();
  const removing = useOpened();
  return (
    <StackPage
      title={computer.name}
      line={<StandingLine computer={computer} />}
      back="Computers"
      onBack={onBack}
      action={
        <Button
          variant="secondary"
          size="sm"
          disabled={computer.renaming || computer.removing}
          onClick={() => renaming.onOpenChange(true)}
        >
          Rename
        </Button>
      }
    >
      <div
        aria-busy={computer.removing || undefined}
        className={cn(
          COLUMN_CLASS,
          'flex flex-col gap-4 pt-4 pb-8 transition-opacity duration-200 ease-out motion-reduce:transition-none',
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
        <Update computer={computer} onChange={onChange} />
        <Apps section={section} onOpen={onOpen} onAdd={onAdd} />
        <Button
          variant="ghost"
          flush="start"
          className="mt-6 self-start text-failed-foreground"
          onClick={() => removing.onOpenChange(true)}
        >
          Remove from Connect…
        </Button>
      </div>
      <RenameDialog
        key={renaming.round}
        opened={renaming}
        name={computer.name}
        reported={computer.reported}
        onRename={(displayName) =>
          onChange({ _tag: 'Rename', computer: computer.id, displayName })
        }
      />
      <ConfirmSheet
        opened={removing}
        title={`Remove ${computer.name}?`}
        description="Its apps and their data stay on it. Run the connect command there to bring it back."
        action="Remove"
        onConfirm={() =>
          onChange({ _tag: 'RemoveComputer', computer: computer.id })
        }
      />
    </StackPage>
  );
}
