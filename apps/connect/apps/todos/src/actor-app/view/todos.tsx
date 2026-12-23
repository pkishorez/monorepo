import { CheckIcon, MonitorOffIcon, Trash2Icon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import {
  List,
  ListCaption,
  ListCheck,
  ListItem,
  ListText,
  ListTitle,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Checkbox } from '@kestack/web-platform/ui/components/checkbox';
import {
  Empty,
  EmptyDescription,
  EmptyIcon,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import { cn } from '@kestack/web-platform/ui/foundations';
import { awayLine, showsComputers, todoRows } from '../shared/index.ts';
import type { AppShape } from '../shape.ts';

export function Todos(self: ViewPropsOf<typeof AppShape>) {
  const { send } = self;
  const { rows, status } = todoRows(self);
  if (status === 'loading')
    return (
      <div className="flex flex-col gap-2" aria-label="Loading">
        <Skeleton className="h-10" />
        <Skeleton className="h-10" />
        <Skeleton className="h-10" />
      </div>
    );
  if (status === 'away')
    return (
      <Empty>
        <EmptyIcon>
          <MonitorOffIcon />
        </EmptyIcon>
        <EmptyTitle>{awayLine(self)}</EmptyTitle>
        <EmptyDescription>Todos show here once it is back.</EmptyDescription>
      </Empty>
    );
  if (rows.length === 0)
    return (
      <Empty>
        <EmptyIcon>
          <CheckIcon />
        </EmptyIcon>
        <EmptyTitle>Nothing to do</EmptyTitle>
        <EmptyDescription>
          Add what comes up, and tick it off here.
        </EmptyDescription>
      </Empty>
    );
  const namesComputers = showsComputers(self);
  return (
    <List aria-label="Todos">
      {rows.map(({ computer, row: { todoId, title, done } }) => {
        const { computerId, name, reachable } = computer;
        return (
          <ListItem key={`${computerId}/${todoId}`} divider="check">
            <div
              className={cn(
                rowClass({ lines: namesComputers ? 2 : 1, press: false }),
                !reachable && 'opacity-50',
              )}
            >
              <label className="flex min-h-11 min-w-0 flex-1 items-center gap-3">
                <ListCheck>
                  <Checkbox
                    aria-label={title}
                    disabled={!reachable}
                    checked={done}
                    onCheckedChange={(checked) =>
                      send({
                        _tag: 'DoneChanged',
                        computerId,
                        todoId,
                        done: checked === true,
                      })
                    }
                  />
                </ListCheck>
                <ListText>
                  <ListTitle>
                    <span
                      className={
                        done ? 'text-muted-foreground line-through' : ''
                      }
                    >
                      {title}
                    </span>
                  </ListTitle>
                  {namesComputers && (
                    <ListCaption>
                      {reachable ? name : `${name}, can’t be reached`}
                    </ListCaption>
                  )}
                </ListText>
              </label>
              <Button
                variant="ghost"
                size="icon"
                disabled={!reachable}
                aria-label={`Delete ${title}`}
                onClick={() =>
                  send({ _tag: 'TodoDeleted', computerId, todoId })
                }
              >
                <Trash2Icon aria-hidden />
              </Button>
            </div>
          </ListItem>
        );
      })}
    </List>
  );
}
