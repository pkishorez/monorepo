import { ListChecksIcon, XIcon } from 'lucide-react';
import type { KeyboardEvent } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import {
  List,
  ListCheck,
  ListItem,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { SwipeRow } from '@kestack/web-platform/recipes/swipe-row';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Checkbox } from '@kestack/web-platform/ui/components/checkbox';
import {
  Empty,
  EmptyDescription,
  EmptyIcon,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import { Assets } from './assets.tsx';
import {
  assetsShownOf,
  isPending,
  leftOf,
  todosOf,
  type TodoListShape,
} from '../logic/shared/index.ts';

type BodyProps = ViewPropsOf<typeof TodoListShape>;

const CHECKBOX = 'button[role="checkbox"]';

const focusBeside = (row: HTMLElement) => {
  const item = row.closest('li');
  const beside = item?.nextElementSibling ?? item?.previousElementSibling;
  beside?.querySelector<HTMLElement>(CHECKBOX)?.focus();
};

function Loading() {
  return (
    <div aria-busy className="flex flex-col">
      {[0.6, 0.45, 0.7].map((width) => (
        <div key={width} className="flex min-h-row items-center gap-3">
          <span className="flex w-5 shrink-0 justify-center">
            <Skeleton className="size-5" />
          </span>
          <Skeleton className="h-4" style={{ width: `${width * 100}%` }} />
        </div>
      ))}
    </div>
  );
}

export function Body(self: BodyProps) {
  const { model, props, send } = self;
  const todos = todosOf(self);
  const removeOn = (id: string) => (event: KeyboardEvent<HTMLElement>) => {
    if (event.key !== 'Delete' && event.key !== 'Backspace') return;
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey)
      return;
    if (!props.writable) return;
    event.preventDefault();
    focusBeside(event.currentTarget);
    send({ _tag: 'Removed', id });
  };
  if (isPending(self))
    return props.writable ? (
      <Loading />
    ) : (
      <p className="py-10 text-center text-body text-pretty text-muted-foreground">
        This phone hasn’t saved the to-dos of{' '}
        <span className="font-medium">{props.name}</span> yet.
      </p>
    );
  return (
    <div className="flex flex-col">
      {todos.length === 0 ? (
        <Empty>
          <EmptyIcon>
            <ListChecksIcon aria-hidden />
          </EmptyIcon>
          <EmptyTitle>Nothing to do</EmptyTitle>
          <EmptyDescription>
            To-dos you add here are kept on {props.computerName}, in{' '}
            <span className="font-medium">{props.name}</span>.
          </EmptyDescription>
        </Empty>
      ) : (
        <List aria-label="To-dos">
          {todos.map((todo) => (
            <ListItem
              key={`${todo.id}-${model.returned}`}
              divider="check"
              className="before:z-1"
            >
              <SwipeRow
                direction="left"
                enabled={props.writable}
                sounds={false}
                label={
                  <>
                    <XIcon aria-hidden /> Remove
                  </>
                }
                onSwipe={() => send({ _tag: 'Removed', id: todo.id })}
                className="rounded-none"
              >
                <div
                  onKeyDown={removeOn(todo.id)}
                  className={`group/row ${rowClass({ lines: 1, press: false })}`}
                >
                  <label className="flex min-w-0 flex-1 cursor-pointer gap-3 has-data-disabled:cursor-default">
                    <ListCheck>
                      <Checkbox
                        checked={todo.done}
                        disabled={!props.writable}
                        onCheckedChange={(checked) =>
                          send({
                            _tag: 'Marked',
                            id: todo.id,
                            done: checked === true,
                          })
                        }
                      />
                    </ListCheck>
                    <span
                      className={
                        todo.done
                          ? 'min-w-0 flex-1 text-control wrap-anywhere text-muted-foreground line-through decoration-border'
                          : 'min-w-0 flex-1 text-control wrap-anywhere'
                      }
                    >
                      {todo.title}
                    </span>
                  </label>
                  <span className="flex h-0 items-center transition-opacity duration-150 ease-out pointer-fine:opacity-0 pointer-fine:group-focus-within/row:opacity-100 pointer-fine:group-hover/row:opacity-100">
                    <Button
                      variant="quiet"
                      size="icon-sm"
                      flush="end"
                      aria-label={`Remove ${todo.title}`}
                      disabled={!props.writable}
                      onClick={() => send({ _tag: 'Removed', id: todo.id })}
                    >
                      <XIcon aria-hidden />
                    </Button>
                  </span>
                </div>
              </SwipeRow>
            </ListItem>
          ))}
        </List>
      )}
      {model.problem !== null && (
        <p role="alert" className="pt-3 text-caption text-failed-foreground">
          {model.problem}
        </p>
      )}
      {todos.length > 0 && (
        <p className="pt-2 text-caption text-muted-foreground tabular-nums">
          {leftOf(self)} left
        </p>
      )}
      <Assets shown={assetsShownOf(self)} />
    </div>
  );
}
