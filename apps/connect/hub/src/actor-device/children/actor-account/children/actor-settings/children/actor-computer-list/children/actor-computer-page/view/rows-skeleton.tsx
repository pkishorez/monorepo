import { List, ListItem, rowClass } from '@kestack/web-platform/ui/blocks/list';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import {
  INSET_ITEM_CLASS,
  INSET_LIST_CLASS,
} from '../../../../../../../view/shared/index.ts';

const TITLES = ['w-28', 'w-20', 'w-24', 'w-16'];
const CAPTIONS = ['w-44', 'w-28', 'w-36', 'w-32'];

export function RowsSkeleton({
  rows,
  label,
  lead = false,
  end,
}: {
  readonly rows: number;
  readonly label: string;
  readonly lead?: boolean;
  readonly end: 'switch' | 'menu';
}) {
  return (
    <div role="status" aria-label={label} aria-busy>
      <List className={INSET_LIST_CLASS}>
        {Array.from({ length: rows }, (_, row) => (
          <ListItem
            key={row}
            divider={lead ? 'glyph' : 'text'}
            className={INSET_ITEM_CLASS}
          >
            <div className={rowClass({ lines: 2, press: false })}>
              {lead && (
                <span data-list-lead className="flex w-9 justify-center">
                  <Skeleton className="size-5 rounded-full" />
                </span>
              )}
              <span className="flex min-w-0 flex-1 flex-col gap-2">
                <Skeleton className={`h-3.5 ${TITLES[row % TITLES.length]}`} />
                <Skeleton
                  className={`h-3 ${CAPTIONS[row % CAPTIONS.length]}`}
                />
              </span>
              {end === 'switch' ? (
                <Skeleton className="h-6 w-11 rounded-full pointer-fine:h-5 pointer-fine:w-9" />
              ) : (
                <Skeleton className="mr-3 h-1.5 w-5" />
              )}
            </div>
          </ListItem>
        ))}
      </List>
    </div>
  );
}
