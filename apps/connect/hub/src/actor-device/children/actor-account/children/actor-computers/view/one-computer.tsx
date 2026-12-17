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
  Failure,
  INSET_ITEM_CLASS,
  INSET_LIST_CLASS,
} from '../../../view/shared/index.ts';
import { AppRow } from './app-row.tsx';
import { Outdated } from './outdated.tsx';
import { Update } from './update.tsx';

export function OneComputer({
  section: { computer, addable },
  onOpen,
  onAdd,
  onChange,
  onDismiss,
}: {
  readonly section: Section;
  readonly onOpen: (plugin: string) => void;
  readonly onAdd: () => void;
  readonly onChange: (change: Change) => void;
  readonly onDismiss: (id: string) => void;
}) {
  const { apps, failure } = computer;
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
      <Update computer={computer} onChange={onChange} />
      {apps.length === 0 ? (
        <div className="flex flex-col items-start gap-4 pt-3">
          <p className="text-body text-pretty text-muted-foreground">
            {addable
              ? 'Nothing runs on this Computer yet. Add an app, and it opens from here and every device of yours.'
              : 'No apps to add yet.'}
          </p>
          {addable && <Button onClick={onAdd}>Add your first app</Button>}
        </div>
      ) : (
        <List
          className={INSET_LIST_CLASS}
          aria-label={`Apps on ${computer.name}`}
        >
          {apps.map((row) => (
            <AppRow
              key={row.plugin}
              row={row}
              onOpen={() => onOpen(row.plugin)}
            />
          ))}
          {addable && (
            <ListItem divider="glyph" className={INSET_ITEM_CLASS}>
              <button
                type="button"
                {...ROW_DATA}
                aria-label={`Add an app to ${computer.name}`}
                className={cn(rowClass(), 'text-muted-foreground')}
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
      )}
    </div>
  );
}
