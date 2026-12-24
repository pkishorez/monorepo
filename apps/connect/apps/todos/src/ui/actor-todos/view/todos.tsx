import { CheckIcon, MonitorOffIcon, Trash2Icon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { awayLine, hasManyComputers } from '@kestack/connect-sdk/ui';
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
import { ContextMenu } from '@kestack/web-platform/ui/components/context-menu';
import {
  Empty,
  EmptyDescription,
  EmptyIcon,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import { MenuItem } from '@kestack/web-platform/ui/components/menu';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import { todoRows } from '../shared/index.ts';
import type { TodosShape } from '../shape.ts';

export function Todos(self: ViewPropsOf<typeof TodosShape>) {
  const { send } = self;
  const computers = self.data.computers.value;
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
        <EmptyTitle>{awayLine(computers)}</EmptyTitle>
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
  const namesComputers = hasManyComputers(computers);
  return (
    <List aria-label="Todos">
      {rows.map(({ computer, row: { todoId, title, done } }) => {
        const { computerId, name, reachable } = computer;
        const askToDelete = () =>
          send({ _tag: 'DeleteOpened', computerId, todoId });
        return (
          <ListItem key={`${computerId}/${todoId}`} divider="check">
            <ContextMenu
              label={title}
              disabled={!reachable}
              className={rowClass({
                lines: namesComputers ? 2 : 1,
                press: false,
              })}
              items={
                <MenuItem destructive onClick={askToDelete}>
                  <Trash2Icon aria-hidden /> Delete
                </MenuItem>
              }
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
                      {reachable ? name : `Can’t reach ${name}`}
                    </ListCaption>
                  )}
                </ListText>
              </label>
              <Button
                variant="ghost"
                size="icon"
                disabled={!reachable}
                aria-label={`Delete ${title}`}
                onClick={askToDelete}
              >
                <Trash2Icon aria-hidden />
              </Button>
            </ContextMenu>
          </ListItem>
        );
      })}
    </List>
  );
}
