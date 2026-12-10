import { EllipsisIcon } from 'lucide-react';
import { useId } from 'react';
import { Freshness } from '@kestack/web-platform/ui/blocks/freshness';
import { List } from '@kestack/web-platform/ui/blocks/list';
import { StatusDot } from '@kestack/web-platform/ui/blocks/status-dot';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
} from '@kestack/web-platform/ui/components/menu';
import { cn } from '@kestack/web-platform/ui/foundations';
import type { Change } from '../../../logic/shared/index.ts';
import type { ComputerRow } from '../logic/shared/index.ts';
import {
  ConfirmSheet,
  Failure,
  INSET_LIST_CLASS,
  useOpened,
} from '../../../view/shared/index.ts';
import { PluginRow } from './plugin-row.tsx';
import { RenameSheet } from './rename-sheet.tsx';

function Standing({ computer }: { readonly computer: ComputerRow }) {
  if (computer.removing) return <>Removing…</>;
  const kind = computer.kind === null ? '' : ` · ${computer.kind}`;
  if (computer.online)
    return (
      <>
        {computer.outdated ? 'Online · Needs an update' : 'Online'}
        {kind}
      </>
    );
  return (
    <>
      Offline · seen <Freshness at={computer.lastSeen} />
      {kind}
    </>
  );
}

export function ComputerSection({
  computer,
  onChange,
  onDismiss,
}: {
  readonly computer: ComputerRow;
  readonly onChange: (change: Change) => void;
  readonly onDismiss: (id: string) => void;
}) {
  const heading = useId();
  const renaming = useOpened();
  const removing = useOpened();
  const { failure } = computer;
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
            <span className="truncate">
              <Standing computer={computer} />
            </span>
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
      {failure !== null && (
        <Failure
          className="mb-3"
          attempt={failure.attempt}
          reason={failure.reason}
          onRetry={() => onChange(failure.change)}
          onDismiss={() => onDismiss(failure.id)}
        />
      )}
      {computer.noApps ? (
        <p className="text-body text-pretty text-muted-foreground">
          No apps yet. Add one with{' '}
          <code className="font-mono text-foreground">ke-connect add</code>.
        </p>
      ) : computer.plugins.length === 0 ? (
        <p className="text-body text-muted-foreground">
          No apps are on here. Turn one on in Settings.
        </p>
      ) : (
        <List
          className={INSET_LIST_CLASS}
          aria-label={`Apps on ${computer.name}`}
        >
          {computer.plugins.map((row) => (
            <PluginRow
              key={row.plugin}
              row={row}
              online={computer.online}
              onChange={(change) =>
                onChange({ ...change, computer: computer.id })
              }
              onRetry={onChange}
              onDismiss={onDismiss}
            />
          ))}
        </List>
      )}
      <RenameSheet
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
        description="Cloud forgets this Computer. Its apps and their data stay on it. Run the connect command on it again to bring it back."
        action="Remove"
        onConfirm={() =>
          onChange({ _tag: 'RemoveComputer', computer: computer.id })
        }
      />
    </section>
  );
}
