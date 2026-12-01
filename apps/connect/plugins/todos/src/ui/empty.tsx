import { ListChecksIcon } from 'lucide-react';
import {
  Empty,
  EmptyDescription,
  EmptyIcon,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';

export function TodosEmpty() {
  return (
    <Empty className="flex-1">
      <EmptyIcon>
        <ListChecksIcon aria-hidden />
      </EmptyIcon>
      <EmptyTitle>Pick an Instance</EmptyTitle>
      <EmptyDescription>
        Its to-dos show here. Each Instance keeps its own list.
      </EmptyDescription>
    </Empty>
  );
}
