import {
  List,
  ListCaption,
  ListDot,
  ListItem,
  ListText,
  ListTitle,
  ROW_DATA,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import { Thumb, useRising } from '../../../view/shared/index.ts';
import { type Row as RowData, rowLineOf } from '../logic/shared/index.ts';

export function Row({
  row,
  onOpen,
}: {
  readonly row: RowData;
  readonly onOpen: () => void;
}) {
  const overall = useRising(`${row.key}/${row.id}`, row.overall ?? 0);
  const shown = row.overall === null ? null : overall;
  return (
    <ListItem divider="media">
      <button
        type="button"
        {...ROW_DATA}
        aria-current={row.current ? 'page' : undefined}
        onClick={onOpen}
        className={rowClass({ lines: 2 })}
      >
        <Thumb
          url={row.thumbnail}
          progress={row.state === 'running' ? shown : null}
        />
        <ListText>
          <ListTitle>{row.title ?? `YouTube video ${row.id}`}</ListTitle>
          <span className="flex min-w-0 items-center gap-1.5">
            {row.tone !== null && <ListDot tone={row.tone} line="caption" />}
            <ListCaption>
              {row.state === 'failed' ? (
                <span className="text-failed-foreground">
                  {rowLineOf(row, shown)}
                </span>
              ) : (
                rowLineOf(row, shown)
              )}
            </ListCaption>
          </span>
        </ListText>
      </button>
    </ListItem>
  );
}

export function RowSkeletons({ count = 2 }: { readonly count?: number }) {
  return (
    <div role="status" aria-label="Loading videos">
      <List>
        {Array.from({ length: count }, (_, at) => (
          <ListItem key={at} divider="media">
            <div aria-hidden className={rowClass({ lines: 2, press: false })}>
              <Skeleton className="aspect-video w-24 shrink-0 rounded-md" />
              <div className="flex flex-1 flex-col gap-2 pt-0.5">
                <Skeleton className="h-3.5 w-4/5" />
                <Skeleton className="h-3 w-2/5" />
              </div>
            </div>
          </ListItem>
        ))}
      </List>
    </div>
  );
}
