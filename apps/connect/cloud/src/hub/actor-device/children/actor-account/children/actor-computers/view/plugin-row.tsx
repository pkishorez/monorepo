import {
  ListCaption,
  ListItem,
  ListText,
  ListTitle,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { StatusDot } from '@kestack/web-platform/ui/blocks/status-dot';
import { Button } from '@kestack/web-platform/ui/components/button';
import type { Change } from '../../../logic/shared/index.ts';
import type { PluginRow as Row } from '../logic/shared/index.ts';
import {
  Failure,
  GlyphTile,
  INSET_ITEM_CLASS,
  Why,
} from '../../../view/shared/index.ts';

interface Run {
  readonly _tag: 'Stop' | 'Start' | 'Reload';
  readonly plugin: string;
}

export function PluginRow({
  row,
  online,
  onChange,
  onRetry,
  onDismiss,
}: {
  readonly row: Row;
  readonly online: boolean;
  readonly onChange: (change: Run) => void;
  readonly onRetry: (change: Change) => void;
  readonly onDismiss: (id: string) => void;
}) {
  const { failure } = row;
  const run = (tag: Run['_tag'], variant: 'secondary' | 'ghost') => (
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
    <ListItem divider="glyph" className={INSET_ITEM_CLASS}>
      <div className={rowClass({ lines: 2, press: false })}>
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
        {online && (
          <div className="flex shrink-0 items-center gap-1">
            {row.why !== null && run('Reload', 'secondary')}
            {row.running
              ? run('Stop', row.why === null ? 'secondary' : 'ghost')
              : run('Start', 'secondary')}
          </div>
        )}
      </div>
      {row.why !== null && (
        <Why
          why={row.why}
          className="pr-(--gutter) pb-3 pl-[calc(var(--gutter)+48px)]"
        />
      )}
      {row.update !== null && (
        <p className="pr-(--gutter) pb-3 pl-[calc(var(--gutter)+48px)] text-caption text-pretty text-muted-foreground">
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
    </ListItem>
  );
}
