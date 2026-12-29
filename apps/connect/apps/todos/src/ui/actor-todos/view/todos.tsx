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
import { List, ListItem } from '@kestack/web-platform/ui/blocks/list';
import { SwipeRow } from '@kestack/web-platform/ui/blocks/swipe-row';
import { Button } from '@kestack/web-platform/ui/components/button';
import { CheckboxRow } from '@kestack/web-platform/ui/components/checkbox';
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
            <Button onClick={() => send({ _tag: 'AddOpened' })}>
              Add a todo
            </Button>
          </EmptyActions>
        )}
      </Empty>
    );
  const namesComputers = hasManyComputers(computers);
  return (
    <List aria-label="Todos">
      {rows.map(({ computer, row: { todoId, title, done, createdAt } }) => {
        const { computerId, name, reachable } = computer;
        const isOpened = isThing(self, computerId, todoId);
        const change = (isDone: boolean) =>
          send({ _tag: 'DoneChanged', computerId, todoId, done: isDone });
        const remove = () =>
          send({
            _tag: 'DeleteAsked',
            computerId,
            todoId,
            todo: { title, done, createdAt },
          });
        return (
          <ListItem
            key={`${computerId}/${todoId}`}
            divider="check"
            className="before:z-1"
          >
            <SwipeRow
              className="rounded-none"
              enabled={reachable}
              onSwipe={remove}
            >
              <SwipeRow
                className="rounded-none"
                direction="right"
                tone="quiet"
                returns
                label={done ? 'Not done' : 'Done'}
                enabled={reachable}
                onSwipe={() => change(!done)}
              >
                <ContextMenu
                  label={title}
                  disabled={!reachable}
                  className={cn(
                    'flex items-center pr-2 hover:bg-foreground/5',
                    isOpened && 'bg-foreground/5',
                  )}
                  items={
                    <MenuItem destructive onClick={remove}>
                      <Trash2Icon aria-hidden /> Delete
                    </MenuItem>
                  }
                >
                  <div
                    ref={isOpened ? keepInView : undefined}
                    aria-current={isOpened || undefined}
                    className="min-w-0 flex-1 scroll-my-2"
                  >
                    <CheckboxRow
                      className="min-h-row px-(--gutter) not-data-disabled:hover:bg-transparent"
                      title={
                        <span
                          className={cn(
                            'transition-colors duration-150 ease-out',
                            done && 'text-muted-foreground line-through',
                          )}
                        >
                          {title}
                        </span>
                      }
                      caption={
                        namesComputers
                          ? reachable
                            ? name
                            : `Can’t reach ${name}`
                          : null
                      }
                      disabled={!reachable}
                      checked={done}
                      onCheckedChange={(checked) => change(checked === true)}
                    />
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="text-muted-foreground pointer-coarse:not-focus-visible:sr-only"
                    disabled={!reachable}
                    aria-label={`Delete ${title}`}
                    onClick={remove}
                  >
                    <Trash2Icon aria-hidden />
                  </Button>
                </ContextMenu>
              </SwipeRow>
            </SwipeRow>
          </ListItem>
        );
      })}
    </List>
  );
}
