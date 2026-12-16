import { useId } from 'react';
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
import { ComputerMenu } from './computer-menu.tsx';
import { Outdated } from './outdated.tsx';
import { Update } from './update.tsx';
import { StandingLine } from './standing.tsx';

interface Acting {
  readonly onPick: (computer: string) => void;
  readonly onChange: (change: Change) => void;
  readonly onDismiss: (id: string) => void;
}

function ComputerSection({
  section: { computer, addable },
  onPick,
  onChange,
  onDismiss,
}: { readonly section: Section } & Acting) {
  const heading = useId();
  const { apps, failure } = computer;
  const adding = `Add an app to ${computer.name}`;
  return (
    <section
      aria-labelledby={heading}
      aria-busy={computer.removing || undefined}
      className={cn(
        'flex flex-col gap-2 transition-opacity duration-200 ease-out motion-reduce:transition-none',
        computer.removing && 'pointer-events-none opacity-50',
      )}
    >
      <div className="flex items-center gap-2">
        <div className="flex min-w-0 flex-1 flex-col">
          <h2 id={heading} className="truncate text-bar">
            {computer.name}
          </h2>
          <span className="flex min-w-0 text-caption text-muted-foreground">
            <StandingLine computer={computer} counted={false} />
          </span>
        </div>
        <ComputerMenu flush computer={computer} onChange={onChange} />
      </div>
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
        <div className="flex min-h-11 items-center justify-between gap-3">
          <p className="text-body text-muted-foreground">No apps yet</p>
          {addable && (
            <Button
              variant="secondary"
              size="sm"
              aria-label={adding}
              onClick={() => onPick(computer.id)}
            >
              Add an app
            </Button>
          )}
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
              computer={computer.name}
              usable={computer.usable}
              onChange={(change) =>
                onChange({ ...change, computer: computer.id })
              }
              onRetry={onChange}
              onDismiss={onDismiss}
            />
          ))}
          {addable && (
            <ListItem divider="glyph" className={INSET_ITEM_CLASS}>
              <button
                type="button"
                {...ROW_DATA}
                aria-label={adding}
                className={cn(rowClass(), 'text-muted-foreground')}
                onClick={() => onPick(computer.id)}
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
    </section>
  );
}

export function AllComputers({
  sections,
  ...acting
}: { readonly sections: ReadonlyArray<Section> } & Acting) {
  return (
    <div className="flex flex-col gap-7">
      {sections.map((section) => (
        <ComputerSection
          key={section.computer.id}
          section={section}
          {...acting}
        />
      ))}
    </div>
  );
}
