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
} from '../../../view/shared/index.ts';

type Run =
  | { readonly _tag: 'Stop'; readonly plugin: string }
  | { readonly _tag: 'Start'; readonly plugin: string };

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
          <Button
            variant="secondary"
            size="sm"
            disabled={row.busy}
            aria-label={`${row.running ? 'Stop' : 'Start'} ${row.title}`}
            onClick={() =>
              onChange({
                _tag: row.running ? 'Stop' : 'Start',
                plugin: row.plugin,
              })
            }
          >
            {row.running ? 'Stop' : 'Start'}
          </Button>
        )}
      </div>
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
