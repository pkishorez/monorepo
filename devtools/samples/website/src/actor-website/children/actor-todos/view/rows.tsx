import { CheckIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import {
  List,
  ListCaption,
  ListItem,
  ListText,
  ListTitle,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import {
  Empty,
  EmptyDescription,
  EmptyIcon,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import type { TodosShape } from '../shape.ts';

export function Rows({ data }: Pick<ViewPropsOf<typeof TodosShape>, 'data'>) {
  const todos = data.todos.value;
  if (todos._tag === 'Pending')
    return (
      <div aria-label="Loading" className="flex flex-col">
        {['w-3/5', 'w-2/5', 'w-1/2'].map((width) => (
          <div key={width} className="flex min-h-row-2 items-center">
            <Skeleton className={`h-4 ${width}`} />
          </div>
        ))}
      </div>
    );
  if (todos.value === null)
    return (
      <p role="alert" className="text-label text-destructive">
        Your todos can’t be shown.
      </p>
    );
  if (todos.value.length === 0)
    return (
      <Empty>
        <EmptyIcon>
          <CheckIcon />
        </EmptyIcon>
        <EmptyTitle>Nothing to do</EmptyTitle>
        <EmptyDescription>
          Add one here or with the CLI, and it shows here at once.
        </EmptyDescription>
      </Empty>
    );
  return (
    <List aria-label="Todos">
      {todos.value.map(({ id, title, addedWith }) => (
        <ListItem key={id}>
          <div className={rowClass({ lines: 2, press: false })}>
            <ListText>
              <ListTitle>{title}</ListTitle>
              <ListCaption>Added with {addedWith}</ListCaption>
            </ListText>
          </div>
        </ListItem>
      ))}
    </List>
  );
}
