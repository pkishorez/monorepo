import { CheckIcon, PlusIcon, Trash2Icon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import {
  List,
  ListCheck,
  ListItem,
  ListText,
  ListTitle,
} from '@kestack/web-platform/ui/blocks/list';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Checkbox } from '@kestack/web-platform/ui/components/checkbox';
import {
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
  DialogTitle,
} from '@kestack/web-platform/ui/components/dialog';
import {
  Empty,
  EmptyDescription,
  EmptyIcon,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import { Field, FieldLabel } from '@kestack/web-platform/ui/components/field';
import { Input } from '@kestack/web-platform/ui/components/input';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import { isBlank, todosRead, todosIn } from '../shared/index.ts';
import type { AppShape } from '../shape.ts';

type Self = ViewPropsOf<typeof AppShape>;

export function Body(self: Self) {
  const { root, send } = self;
  return (
    <div {...root} className="mx-auto flex max-w-xl flex-col gap-4 p-4">
      <header className="flex items-center justify-between">
        <h1 className="text-title font-semibold">Todos</h1>
        <Button onClick={() => send({ _tag: 'AddOpened' })}>
          <PlusIcon aria-hidden />
          Add
        </Button>
      </header>
      <Todos {...self} />
      <AddDialog {...self} />
    </div>
  );
}

function Todos(self: Self) {
  const { send } = self;
  const todos = todosIn(self);
  if (todosRead(self)._tag === 'Pending')
    return (
      <div className="flex flex-col gap-2" aria-hidden>
        <Skeleton className="h-10" />
        <Skeleton className="h-10" />
        <Skeleton className="h-10" />
      </div>
    );
  if (todos.length === 0)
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
  return (
    <List aria-label="Todos">
      {todos.map((todo) => (
        <ListItem key={todo.todoId} divider="check">
          <label className="flex min-w-0 flex-1 items-center gap-3 py-2">
            <ListCheck>
              <Checkbox
                checked={todo.done}
                onCheckedChange={(checked) =>
                  send({
                    _tag: 'DoneChanged',
                    todoId: todo.todoId,
                    done: checked === true,
                  })
                }
              />
            </ListCheck>
            <ListText>
              <ListTitle>
                <span
                  className={
                    todo.done ? 'text-muted-foreground line-through' : ''
                  }
                >
                  {todo.title}
                </span>
              </ListTitle>
            </ListText>
          </label>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={`Delete ${todo.title}`}
            onClick={() => send({ _tag: 'TodoDeleted', todoId: todo.todoId })}
          >
            <Trash2Icon aria-hidden />
          </Button>
        </ListItem>
      ))}
    </List>
  );
}

function AddDialog({ state, send }: Self) {
  const title = state._tag === 'Adding' ? state.title : '';
  return (
    <Dialog
      phone="top"
      open={state._tag === 'Adding'}
      onOpenChange={(next: boolean) => {
        if (!next) send({ _tag: 'AddClosed' });
      }}
    >
      <DialogContent>
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            send({ _tag: 'AddConfirmed' });
          }}
        >
          <DialogTitle>Add a todo</DialogTitle>
          <Field>
            <FieldLabel>What to do</FieldLabel>
            <Input
              autoFocus
              value={title}
              onChange={(event) =>
                send({ _tag: 'TitleChanged', title: event.currentTarget.value })
              }
            />
          </Field>
          <DialogActions>
            <DialogClose render={<Button variant="secondary">Cancel</Button>} />
            <Button type="submit" disabled={isBlank(title)}>
              Add
            </Button>
          </DialogActions>
        </form>
      </DialogContent>
    </Dialog>
  );
}
