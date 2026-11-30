import { ListChecksIcon, XIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Checkbox } from '@kestack/web-platform/ui/components/checkbox';
import {
  Empty,
  EmptyDescription,
  EmptyIcon,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import { Label } from '@kestack/web-platform/ui/components/field';
import { Input } from '@kestack/web-platform/ui/components/input';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import { leftOf } from '../logic/shared/index.ts';
import type { ComputerTodosShape } from '../logic/shared/index.ts';

type BodyProps = ViewPropsOf<typeof ComputerTodosShape>;

export function Body(self: BodyProps) {
  const { model, state, send } = self;
  const ready = state._tag === 'Ready';
  return (
    <section
      aria-label={`To-dos on ${model.label}`}
      className="flex flex-col gap-4"
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          const form = event.currentTarget;
          const title = String(new FormData(form).get('title') ?? '');
          if (title.trim() === '') return;
          send({ _tag: 'Added', title });
          form.reset();
        }}
        className="flex items-center gap-2"
      >
        <Input
          name="title"
          aria-label={`New to-do on ${model.label}`}
          placeholder="Add a to-do"
          autoComplete="off"
          enterKeyHint="done"
          disabled={!ready}
          className="flex-1"
        />
        <Button type="submit" disabled={!ready}>
          Add
        </Button>
      </form>
      {model.problem !== null && (
        <p role="alert" className="text-body text-destructive">
          That didn’t go through: {model.problem}
        </p>
      )}
      {state._tag === 'Loading' && (
        <div aria-busy className="flex flex-col gap-3">
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-11 w-2/3" />
        </div>
      )}
      {state._tag === 'Failed' && (
        <div className="flex items-center justify-between gap-3">
          <p role="alert" className="text-body text-destructive">
            Couldn’t reach {model.label}: {state.reason}
          </p>
          <Button variant="secondary" onClick={() => send({ _tag: 'Retried' })}>
            Try again
          </Button>
        </div>
      )}
      {ready && model.todos.length === 0 && (
        <Empty className="py-10">
          <EmptyIcon>
            <ListChecksIcon aria-hidden />
          </EmptyIcon>
          <EmptyTitle>Nothing to do</EmptyTitle>
          <EmptyDescription>
            To-dos you add here are kept on {model.label}.
          </EmptyDescription>
        </Empty>
      )}
      {ready && model.todos.length > 0 && (
        <div className="flex flex-col gap-1">
          <ul className="-mx-3 flex flex-col">
            {model.todos.map((todo) => (
              <li
                key={todo.id}
                className="flex min-h-12 items-center gap-1 rounded-lg pl-3 transition-colors duration-150 hover:bg-accent"
              >
                <Label className="flex min-h-12 flex-1 cursor-pointer items-center gap-3 font-normal">
                  <Checkbox
                    checked={todo.done}
                    onCheckedChange={(checked) =>
                      send({
                        _tag: 'Marked',
                        id: todo.id,
                        done: checked === true,
                      })
                    }
                  />
                  <span
                    className={
                      todo.done
                        ? 'min-w-0 text-body wrap-anywhere text-muted-foreground line-through'
                        : 'min-w-0 text-body wrap-anywhere'
                    }
                  >
                    {todo.title}
                  </span>
                </Label>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label={`Remove ${todo.title}`}
                  onClick={() => send({ _tag: 'Removed', id: todo.id })}
                  className="text-muted-foreground"
                >
                  <XIcon aria-hidden />
                </Button>
              </li>
            ))}
          </ul>
          <p className="text-caption text-muted-foreground tabular-nums">
            {leftOf(self)} left on {model.label}
          </p>
        </div>
      )}
    </section>
  );
}
