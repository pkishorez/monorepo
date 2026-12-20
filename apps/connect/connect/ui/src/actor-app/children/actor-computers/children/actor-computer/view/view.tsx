import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import {
  ListCaption,
  ListItem,
  ListText,
  ListTitle,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import type { ComputerShape } from '../shape.ts';
import { greeting } from '../shared/index.ts';

export function Body({ root, model, data }: ViewPropsOf<typeof ComputerShape>) {
  const said = greeting({ data });
  return (
    <ListItem {...root}>
      <div className={rowClass({ lines: 2, press: false })}>
        <ListText>
          <ListTitle>{model.name}</ListTitle>
          <ListCaption>
            {said ?? <Skeleton className="my-0.5 h-3.5 w-40" />}
          </ListCaption>
        </ListText>
      </div>
    </ListItem>
  );
}
