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
        <div className={rowClass({ press: false })}>
          <ListText>
            <Skeleton className="my-1 h-4 w-32" />
          </ListText>
        </div>
      </ListItem>
    </List>
  );
}
