import {
  List,
  ListItem,
  ListText,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';

export function LoadingRows() {
  return (
    <List aria-label="Loading">
      <ListItem>
        <div className={rowClass({ lines: 2, press: false })}>
          <ListText>
            <Skeleton className="my-0.5 h-4 w-32" />
            <Skeleton className="my-0.5 h-3.5 w-48" />
          </ListText>
        </div>
      </ListItem>
    </List>
  );
}

export function LoadingCard() {
  return (
    <div
      aria-label="Loading"
      className="flex flex-col gap-4 rounded-card bg-foreground/5 p-4"
    >
      <div className="flex flex-col gap-2">
        <Skeleton className="h-5 w-36" />
        <Skeleton className="h-3.5 w-20" />
      </div>
      <Skeleton className="size-14 rounded-card" />
    </div>
  );
}
