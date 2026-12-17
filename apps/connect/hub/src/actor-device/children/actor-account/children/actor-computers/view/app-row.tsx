import { ChevronRightIcon } from 'lucide-react';
import {
  ListCaption,
  ListItem,
  ListText,
  ListTitle,
  ROW_DATA,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { StatusDot } from '@kestack/web-platform/ui/blocks/status-dot';
import { cn } from '@kestack/web-platform/ui/foundations';
import type { AppRow as Row } from '../logic/shared/index.ts';
import { GlyphTile, INSET_ITEM_CLASS } from '../../../view/shared/index.ts';

const saysOf = ({ line, failure, update }: Row) => {
  const said = [
    line === 'Ready' ? null : line,
    failure?.attempt ?? (update === null ? null : 'Update on hold'),
  ].filter((part) => part !== null);
  return said.length === 0 ? null : said.join(' · ');
};

export function AppRow({
  row,
  onOpen,
}: {
  readonly row: Row;
  readonly onOpen: () => void;
}) {
  const says = saysOf(row);
  return (
    <ListItem
      divider="glyph"
      className={cn(
        INSET_ITEM_CLASS,
        'transition-opacity duration-200 ease-out motion-reduce:transition-none',
        row.removing && 'pointer-events-none opacity-50',
      )}
    >
      <button
        type="button"
        {...ROW_DATA}
        aria-busy={row.removing || undefined}
        onClick={onOpen}
        className={rowClass({ lines: 2 })}
      >
        <GlyphTile plugin={row.plugin} title={row.title} />
        <ListText>
          <ListTitle>{row.title}</ListTitle>
          {says !== null && (
            <ListCaption>
              <span className="flex min-w-0 items-center gap-2">
                <StatusDot
                  tone={row.failure === null ? row.tone : 'failed'}
                  stale={row.stale}
                />
                <span className="truncate">{says}</span>
              </span>
            </ListCaption>
          )}
        </ListText>
        <ChevronRightIcon
          aria-hidden
          className="size-4.5 shrink-0 text-muted-foreground"
        />
      </button>
    </ListItem>
  );
}
