import {
  CheckIcon,
  MonitorIcon,
  MonitorOffIcon,
  Trash2Icon,
} from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import {
  awayLine,
  hasManyComputers,
  reachableComputers,
} from '@kestack/connect-sdk/ui';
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
  EmptyActions,
  EmptyDescription,
  EmptyIcon,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import { MenuItem } from '@kestack/web-platform/ui/components/menu';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import { cn } from '@kestack/web-platform/ui/foundations';
import { hasNoComputer, isThing, todoRows } from '../shared/index.ts';
import type { TodosShape } from '../shape.ts';

const keepInView = (row: HTMLElement | null) => {
  if (row === null) return undefined;
  row.scrollIntoView({ block: 'center' });
  const seeAgain = () => row.scrollIntoView({ block: 'nearest' });
  addEventListener('resize', seeAgain);
  return () => removeEventListener('resize', seeAgain);
};

export function Todos(self: ViewPropsOf<typeof TodosShape>) {
  const { send } = self;
  const computers = self.data.computers.value;
  const { rows, status } = todoRows(self);
  if (hasNoComputer(self))
    return (
      <Empty>
        <EmptyIcon>
          <MonitorIcon />
        </EmptyIcon>
        <EmptyTitle>No Computer runs Todos</EmptyTitle>
        <EmptyDescription>
          In the Computers tab, add Todos to a Computer. Your todos are kept
          there.
        </EmptyDescription>
      </Empty>
    );
  if (status === 'loading')
    return (
      <div aria-label="Loading">
        {['w-3/5', 'w-2/5', 'w-1/2'].map((width) => (
          <div key={width} className="flex min-h-13 items-center gap-3">
            <Skeleton className="size-5 rounded-inset" />
            <Skeleton className={cn('h-4', width)} />
          </div>
        ))}
      </div>
    );
  if (status === 'away')
    return (
      <Empty>
        <EmptyIcon>
          <MonitorOffIcon />
        </EmptyIcon>
        <EmptyTitle>{awayLine(computers)}</EmptyTitle>
        <EmptyDescription>
          Your todos show here once it is back.
        </EmptyDescription>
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
        {reachableComputers(computers).length > 0 && (
          <EmptyActions>
            <Button
              variant="secondary"
              onClick={() => send({ _tag: 'AddOpened' })}
            >
              Add a todo
            </Button>
          </EmptyActions>
        )}
      </Empty>
    );
  const namesComputers = hasManyComputers(computers);
  return (
    <List aria-label="Todos">
      {rows.map(({ computer, row: { todoId, title, done } }) => {
        const { computerId, name, reachable } = computer;
        const isOpened = isThing(self, computerId, todoId);
        const askToDelete = () =>
          send({ _tag: 'DeleteOpened', computerId, todoId });
        return (
          <ListItem key={`${computerId}/${todoId}`} divider="check">
            <ContextMenu
              label={title}
              disabled={!reachable}
              className={cn(
                rowClass({ lines: namesComputers ? 2 : 1, press: false }),
                'py-1 pointer-fine:py-1',
                isOpened && 'bg-foreground/5',
              )}
              items={
                <MenuItem destructive onClick={askToDelete}>
                  <Trash2Icon aria-hidden /> Delete
                </MenuItem>
              }
            >
              <label
                ref={isOpened ? keepInView : undefined}
                aria-current={isOpened || undefined}
                className="flex min-h-11 min-w-0 scroll-my-2 flex-1 items-center gap-3"
              >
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
                className="-mr-3.5 text-muted-foreground pointer-fine:-mr-2.5"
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
