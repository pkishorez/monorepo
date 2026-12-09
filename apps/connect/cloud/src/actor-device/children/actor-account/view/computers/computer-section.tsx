import { EllipsisIcon } from 'lucide-react';
import { useId } from 'react';
import { Freshness } from '@kestack/web-platform/ui/blocks/freshness';
import { List, ListSection } from '@kestack/web-platform/ui/blocks/list';
import { StatusDot } from '@kestack/web-platform/ui/blocks/status-dot';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
} from '@kestack/web-platform/ui/components/menu';
import { cn } from '@kestack/web-platform/ui/foundations';
import type { ComputerRow } from '../../logic/shared/index.ts';
import type { Actions } from './actions.ts';
import { RemoveDialog, RenameDialog, useOpened } from './dialogs.tsx';
import { Failure } from './failure.tsx';
import { AvailableRow, EnabledRow } from './plugin-row.tsx';
import { CARD_CLASS } from '../shared/index.ts';

function Standing({ computer }: { readonly computer: ComputerRow }) {
  if (computer.removing) return <>Removing…</>;
  if (computer.online)
    return <>{computer.outdated ? 'Online · Needs an update' : 'Online'}</>;
  return (
    <>
      Offline · seen <Freshness at={computer.lastSeen} />
    </>
  );
}

export function ComputerSection({
  computer,
  actions,
}: {
  readonly computer: ComputerRow;
  readonly actions: Actions;
}) {
  const heading = useId();
  const renaming = useOpened();
  const removing = useOpened();
  const place = {
    computer: computer.id,
    computerName: computer.name,
    actions,
  };
  return (
    <section
      aria-labelledby={heading}
      aria-busy={computer.removing || undefined}
      className={cn(
        'pt-6 transition-opacity duration-200 ease-out first:pt-2 motion-reduce:transition-none',
        computer.removing && 'pointer-events-none opacity-50',
      )}
    >
      <header className="flex items-center gap-3 pb-3">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <h2 id={heading} className="truncate text-bar">
            {computer.name}
          </h2>
          <p className="flex items-center gap-1.5 text-caption text-muted-foreground tabular-nums">
            <StatusDot
              tone={
                computer.removing ? 'busy' : computer.online ? 'ready' : 'idle'
              }
            />
            <Standing computer={computer} />
          </p>
        </div>
        <Menu>
          <MenuTrigger
            render={<Button variant="ghost" size="icon" flush="end" />}
            aria-label={`More for ${computer.name}`}
          >
            <EllipsisIcon aria-hidden />
          </MenuTrigger>
          <MenuContent side="bottom" align="end" className="w-52">
            <MenuItem
              disabled={computer.renaming}
              onClick={() => renaming.onOpenChange(true)}
            >
              Rename…
            </MenuItem>
            <MenuItem destructive onClick={() => removing.onOpenChange(true)}>
              Remove from Connect…
            </MenuItem>
          </MenuContent>
        </Menu>
      </header>
      {computer.failure !== null && (
        <Failure
          className="mb-3"
          write={computer.failure}
          onRetry={() =>
            computer.failure !== null && actions.change(computer.failure.change)
          }
          onDismiss={() =>
            computer.failure !== null && actions.dismiss(computer.failure.id)
          }
        />
      )}
      {computer.enabled.length > 0 && (
        <List className={CARD_CLASS} aria-label={`Plugins on ${computer.name}`}>
          {computer.enabled.map((row) => (
            <EnabledRow
              key={`${row.local ? 'local' : 'plugin'}:${row.plugin}`}
              row={row}
              place={place}
            />
          ))}
        </List>
      )}
      {computer.available.length > 0 && (
        <ListSection
          title={computer.enabled.length > 0 ? 'More Plugins' : 'Plugins'}
          className={computer.enabled.length > 0 ? 'mt-5' : 'mt-0'}
        >
          <List
            className={CARD_CLASS}
            aria-label={`More Plugins for ${computer.name}`}
          >
            {computer.available.map((row) => (
              <AvailableRow
                key={`${row.local ? 'local' : 'plugin'}:${row.plugin}`}
                row={row}
                place={place}
              />
            ))}
          </List>
        </ListSection>
      )}
      <RenameDialog
        key={renaming.round}
        opened={renaming}
        name={computer.name}
        reported={computer.reported}
        onRename={(displayName) =>
          actions.change({
            _tag: 'Rename',
            computer: computer.id,
            displayName,
          })
        }
      />
      <RemoveDialog
        opened={removing}
        name={computer.name}
        onRemove={() =>
          actions.change({ _tag: 'Remove', computer: computer.id })
        }
      />
    </section>
  );
}
