import { EllipsisIcon } from 'lucide-react';
import {
  ListCaption,
  ListItem,
  ListText,
  ListTitle,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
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
import type { AppRow as Row } from '../logic/shared/index.ts';
import {
  ConfirmSheet,
  Failure,
  GlyphTile,
  INSET_ITEM_CLASS,
  useOpened,
  Why,
} from '../../../view/shared/index.ts';

interface Run {
  readonly _tag: 'Stop' | 'Start' | 'Reload' | 'TurnOff';
  readonly plugin: string;
}

const UNDER_THE_TEXT = 'pr-(--gutter) pb-3 pl-[calc(var(--gutter)+48px)]';

export function AppRow({
  row,
  computer,
  usable,
  onChange,
  onRetry,
  onDismiss,
}: {
  readonly row: Row;
  readonly computer: string;
  readonly usable: boolean;
  readonly onChange: (change: Run) => void;
  readonly onRetry: (change: Change) => void;
  readonly onDismiss: (id: string) => void;
}) {
  const removing = useOpened();
  const { failure } = row;
  const run = (
    tag: 'Stop' | 'Start' | 'Reload',
    variant: 'secondary' | 'ghost',
  ) => (
    <Button
      variant={variant}
      size="sm"
      disabled={row.busy}
      aria-label={`${tag} ${row.title}`}
      onClick={() => onChange({ _tag: tag, plugin: row.plugin })}
    >
      {tag}
    </Button>
  );
  return (
    <ListItem
      divider="glyph"
      className={cn(
        INSET_ITEM_CLASS,
        'transition-opacity duration-200 ease-out motion-reduce:transition-none',
        row.removing && 'pointer-events-none opacity-50',
      )}
    >
      <div
        aria-busy={row.removing || undefined}
        className={rowClass({ lines: 2, press: false })}
      >
        <GlyphTile plugin={row.plugin} title={row.title} />
        <ListText>
          <ListTitle>{row.title}</ListTitle>
          <ListCaption>
            <span className="flex min-w-0 items-center gap-1.5">
              <StatusDot tone={row.tone} stale={row.stale} />
              <span className="truncate">{row.line}</span>
            </span>
          </ListCaption>
        </ListText>
        <div className="flex shrink-0 items-center gap-1">
          {usable && row.why !== null && run('Reload', 'secondary')}
          {usable &&
            (row.running
              ? run('Stop', row.why === null ? 'secondary' : 'ghost')
              : run('Start', 'secondary'))}
          <Menu>
            <MenuTrigger
              render={<Button variant="ghost" size="icon" flush="end" />}
              aria-label={`More for ${row.title}`}
            >
              <EllipsisIcon aria-hidden />
            </MenuTrigger>
            <MenuContent side="bottom" align="end" className="w-60">
              <MenuItem destructive onClick={() => removing.onOpenChange(true)}>
                Remove from this Computer…
              </MenuItem>
            </MenuContent>
          </Menu>
        </div>
      </div>
      {row.why !== null && <Why why={row.why} className={UNDER_THE_TEXT} />}
      {row.update !== null && (
        <p
          className={cn(
            UNDER_THE_TEXT,
            'text-caption text-pretty text-muted-foreground',
          )}
        >
          Update held: {row.update}
        </p>
      )}
      {failure !== null && (
        <Failure
          className="mr-(--gutter) mb-2 ml-[calc(var(--gutter)+48px)]"
          attempt={failure.attempt}
          reason={failure.reason}
          onRetry={() => onRetry(failure.change)}
          onDismiss={() => onDismiss(failure.id)}
        />
      )}
      <ConfirmSheet
        opened={removing}
        title={`Remove ${row.title} from ${computer}?`}
        description="It stops here. Its data stays on this Computer, so adding it again picks up where it left off."
        action="Remove"
        onConfirm={() => onChange({ _tag: 'TurnOff', plugin: row.plugin })}
      />
    </ListItem>
  );
}
