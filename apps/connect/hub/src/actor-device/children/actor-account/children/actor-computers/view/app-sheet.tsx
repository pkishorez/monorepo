import { PlayIcon, RotateCwIcon, SquareIcon, Trash2Icon } from 'lucide-react';
import { useLayoutEffect, useState } from 'react';
import type { ReactNode } from 'react';
import {
  List,
  ListItem,
  ROW_DATA,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { StatusDot } from '@kestack/web-platform/ui/blocks/status-dot';
import { Button } from '@kestack/web-platform/ui/components/button';
import { DialogActions } from '@kestack/web-platform/ui/components/dialog';
import { cn } from '@kestack/web-platform/ui/foundations';
import type { Change } from '../../../logic/shared/index.ts';
import type { Opened } from '../logic/shared/index.ts';
import {
  Failure,
  INSET_ITEM_CLASS,
  INSET_LIST_CLASS,
  Sheet,
  Why,
} from '../../../view/shared/index.ts';
import { useKept } from './use-kept.ts';

interface Acting {
  readonly onChange: (change: Change) => void;
  readonly onDismiss: (id: string) => void;
  readonly onLeave: () => void;
}

function Act({
  icon,
  disabled = false,
  destructive = false,
  onClick,
  children,
}: {
  readonly icon: ReactNode;
  readonly disabled?: boolean;
  readonly destructive?: boolean;
  readonly onClick: () => void;
  readonly children: ReactNode;
}) {
  return (
    <ListItem divider="dot" className={INSET_ITEM_CLASS}>
      <button
        type="button"
        {...ROW_DATA}
        disabled={disabled}
        onClick={onClick}
        className={cn(
          rowClass(),
          'text-control [&_svg]:size-4.5 [&_svg]:shrink-0',
          destructive
            ? 'text-failed-foreground'
            : '[&_svg]:text-muted-foreground',
          disabled && 'opacity-50',
        )}
      >
        {icon}
        {children}
      </button>
    </ListItem>
  );
}

function Actions({
  opened: { computer, app },
  onChange,
  onDismiss,
  onRemove,
}: Omit<Acting, 'onLeave'> & {
  readonly opened: Opened;
  readonly onRemove: () => void;
}) {
  const { failure } = app;
  const run = (tag: 'Reload' | 'Stop' | 'Start') =>
    onChange({ _tag: tag, computer: computer.id, plugin: app.plugin });
  return (
    <>
      {app.why !== null && (
        <div className="rounded-surface bg-failed-surface px-3.5 py-3 ring-1 ring-failed-border ring-inset">
          <Why why={app.why} className="text-body text-foreground" />
        </div>
      )}
      {app.update !== null && (
        <div className="flex flex-col gap-1 rounded-surface bg-muted/60 px-3.5 py-3">
          <p className="text-label">Update on hold</p>
          <Why why={app.update} />
        </div>
      )}
      {failure !== null && (
        <Failure
          attempt={failure.attempt}
          reason={failure.reason}
          onRetry={() => onChange(failure.change)}
          onDismiss={() => onDismiss(failure.id)}
        />
      )}
      <List
        className={INSET_LIST_CLASS}
        aria-label={`What ${app.title} can do`}
      >
        {computer.usable && app.why !== null && (
          <Act
            icon={<RotateCwIcon aria-hidden />}
            disabled={app.busy}
            onClick={() => run('Reload')}
          >
            Reload
          </Act>
        )}
        {computer.usable && (
          <Act
            icon={
              app.running ? (
                <SquareIcon aria-hidden />
              ) : (
                <PlayIcon aria-hidden />
              )
            }
            disabled={app.busy}
            onClick={() => run(app.running ? 'Stop' : 'Start')}
          >
            {app.running ? 'Stop' : 'Start'}
          </Act>
        )}
        <Act
          destructive
          icon={<Trash2Icon aria-hidden />}
          disabled={app.removing}
          onClick={onRemove}
        >
          Remove from this Computer…
        </Act>
      </List>
    </>
  );
}

function Open({
  opened,
  open,
  onLeave,
  ...acting
}: Acting & { readonly opened: Opened; readonly open: boolean }) {
  const [removing, setRemoving] = useState(false);
  const { computer, app } = opened;
  useLayoutEffect(() => {
    if (open) setRemoving(false);
  }, [open]);
  const leaving = { open, onOpenChange: (next: boolean) => !next && onLeave() };
  if (removing)
    return (
      <Sheet
        opened={leaving}
        title={`Remove ${app.title} from ${computer.name}?`}
        description="It stops here. Its data stays on this Computer, so adding it again picks up where it left off."
      >
        <DialogActions>
          <Button variant="secondary" onClick={() => setRemoving(false)}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={() => {
              acting.onChange({
                _tag: 'TurnOff',
                computer: computer.id,
                plugin: app.plugin,
              });
              onLeave();
            }}
          >
            Remove
          </Button>
        </DialogActions>
      </Sheet>
    );
  return (
    <Sheet
      opened={leaving}
      title={app.title}
      description={
        <span className="flex min-w-0 items-center gap-2">
          <StatusDot tone={app.tone} stale={app.stale} />
          <span className="truncate">
            {app.line} · {computer.name}
          </span>
        </span>
      }
    >
      <Actions opened={opened} {...acting} onRemove={() => setRemoving(true)} />
    </Sheet>
  );
}

export function AppSheet({
  opened,
  ...acting
}: Acting & { readonly opened: Opened | null }) {
  const kept = useKept(opened);
  return kept === null ? null : (
    <Open
      key={`${kept.computer.id}/${kept.app.plugin}`}
      opened={kept}
      open={opened !== null}
      {...acting}
    />
  );
}
