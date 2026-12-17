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
import type { AddRow as Row } from '../logic/shared/index.ts';
import {
  Failure,
  GlyphTile,
  INSET_ITEM_CLASS,
} from '../../../view/shared/index.ts';

export function AddRow({
  row,
  onAdd,
  onRetry,
  onDismiss,
}: {
  readonly row: Row;
  readonly onAdd: (plugin: string) => void;
  readonly onRetry: (change: Change) => void;
  readonly onDismiss: (id: string) => void;
}) {
  const { failure } = row;
  return (
    <ListItem divider="glyph" className={INSET_ITEM_CLASS}>
      <div
        aria-busy={row.adding || undefined}
        className={rowClass({ lines: 2, press: false })}
      >
        <GlyphTile plugin={row.plugin} title={row.title} muted />
        <ListText>
          <ListTitle>{row.title}</ListTitle>
          <ListCaption>
            {row.adding ? (
              <span role="status" className="flex min-w-0 items-center gap-1.5">
                <StatusDot tone="busy" />
                Adding…
              </span>
            ) : (
              <span className="line-clamp-2 whitespace-normal">
                {row.about}
              </span>
            )}
          </ListCaption>
        </ListText>
        <Button
          variant="secondary"
          size="sm"
          disabled={row.adding}
          aria-label={`Add ${row.title}`}
          onClick={() => onAdd(row.plugin)}
        >
          Add
        </Button>
      </div>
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
