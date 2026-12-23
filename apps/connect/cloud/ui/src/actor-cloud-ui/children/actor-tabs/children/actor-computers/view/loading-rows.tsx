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
