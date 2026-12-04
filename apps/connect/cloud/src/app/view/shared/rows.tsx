import { List, ListItem, rowClass } from '@kestack/web-platform/ui/blocks/list';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';

export function RowsSkeleton({ rows = 3 }: { readonly rows?: number }) {
  return (
    <div aria-busy className="mt-7">
      <List>
        {Array.from({ length: rows }, (_, at) => (
          <ListItem key={at} divider="glyph">
            <div className={rowClass({ lines: 2, press: false })}>
              <Skeleton className="size-9 shrink-0 rounded-lg" />
              <div className="flex flex-1 flex-col gap-2">
                <Skeleton className="h-3.5 w-2/5" />
                <Skeleton className="h-3 w-3/5" />
              </div>
            </div>
          </ListItem>
        ))}
      </List>
    </div>
  );
}
