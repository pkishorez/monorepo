import { ChevronLeftIcon, EllipsisIcon } from 'lucide-react';
import {
  Header,
  HeaderActions,
  HeaderTitle,
} from '@kestack/web-platform/ui/blocks/header';
import { List, ListSection } from '@kestack/web-platform/ui/blocks/list';
import { Page } from '@kestack/web-platform/ui/blocks/page';
import { StaleBanner } from '@kestack/web-platform/ui/blocks/stale-banner';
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
import type { AddRow as Add, ComputerRow } from '../logic/shared/index.ts';
import {
  ConfirmSheet,
  ConnectCommand,
  Failure,
  INSET_LIST_CLASS,
  useOpened,
} from '../../../view/shared/index.ts';
import { AddRow } from './add-row.tsx';
import { AppRow } from './app-row.tsx';
import { RenameDialog } from './rename-dialog.tsx';
import { Standing } from './standing.tsx';

function Outdated() {
  return (
    <section className="flex flex-col gap-3 rounded-xl bg-failed-surface p-3 ring-1 ring-failed-border">
      <p className="text-body text-pretty">
        This Computer’s Connect is too old to use. Run this on it:
      </p>
      <ConnectCommand />
    </section>
  );
}

export function ComputerPage({
  computer,
  adds,
  stale,
  onBack,
  onChange,
  onDismiss,
}: {
  readonly computer: ComputerRow;
  readonly adds: ReadonlyArray<Add> | null;
  readonly stale: string | null;
  readonly onBack: () => void;
  readonly onChange: (change: Change) => void;
  readonly onDismiss: (id: string) => void;
}) {
  const renaming = useOpened();
  const removing = useOpened();
  const { apps, failure } = computer;
  const first = apps.length === 0;
  return (
    <Page
      header={
        <Header>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Back to Computers"
            onClick={onBack}
          >
            <ChevronLeftIcon aria-hidden />
          </Button>
          <HeaderTitle
            subtitle={
              <span className="flex min-w-0 items-center gap-1.5 tabular-nums">
                <StatusDot tone={computer.tone} />
                <span className="truncate">
                  <Standing computer={computer} />
                </span>
              </span>
            }
          >
            {computer.name}
          </HeaderTitle>
          <HeaderActions>
            <Menu>
              <MenuTrigger
                render={<Button variant="ghost" size="icon" />}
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
                <MenuItem
                  destructive
                  onClick={() => removing.onOpenChange(true)}
                >
                  Remove from Connect…
                </MenuItem>
              </MenuContent>
            </Menu>
          </HeaderActions>
        </Header>
      }
    >
      <div
        aria-busy={computer.removing || undefined}
        className={cn(
          'flex flex-col gap-3 pt-1 transition-opacity duration-200 ease-out motion-reduce:transition-none',
          computer.removing && 'pointer-events-none opacity-50',
        )}
      >
        {stale !== null && (
          <StaleBanner>
            Cloud isn’t answering, so this may be out of date. {stale}
          </StaleBanner>
        )}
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
        description="Cloud forgets this Computer. Its apps and their data stay on it. Run the connect command on it again to bring it back."
        action="Remove"
        onConfirm={() =>
          onChange({ _tag: 'RemoveComputer', computer: computer.id })
        }
      />
    </Page>
  );
}
