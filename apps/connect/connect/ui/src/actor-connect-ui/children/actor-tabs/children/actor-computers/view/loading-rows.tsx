import { List, ListItem, rowClass } from '@kestack/web-platform/ui/blocks/list';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';

export function LoadingRows() {
  return (
    <div aria-hidden className="pt-4">
      <Skeleton className="mb-3 h-4 w-12" />
      <List card>
        {[0, 1].map((key) => (
          <ListItem key={key} divider="glyph">
            <div className={rowClass({ lines: 2, press: false })}>
              <Skeleton className="size-9 rounded-control" />
              <span className="flex flex-col gap-1.5">
                <Skeleton className="h-4 w-24" />
                <Skeleton className="h-3 w-40" />
              </span>
            </div>
          </ListItem>
        ))}
      </List>
    </div>
  );
}
