import { List, ListItem, rowClass } from '@kestack/web-platform/ui/blocks/list';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';

export function LoadingRows() {
  return (
    <List aria-hidden className="pt-2">
      {[0, 1, 2].map((key) => (
        <ListItem key={key}>
          <div className={rowClass({ lines: 2, press: false })}>
            <span className="flex flex-col gap-1.5">
              <Skeleton className="h-4 w-44" />
              <Skeleton className="h-3 w-20" />
            </span>
          </div>
        </ListItem>
      ))}
    </List>
  );
}
