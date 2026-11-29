import { XIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Button } from '@kestack/web-platform/ui-deprecated/components/button';
import { Checkbox } from '@kestack/web-platform/ui-deprecated/components/checkbox';
import { Input } from '@kestack/web-platform/ui-deprecated/components/input';
import { leftOf } from '../logic/shared/index.ts';
import type { ComputerTodosShape } from '../logic/shared/index.ts';

type BodyProps = ViewPropsOf<typeof ComputerTodosShape>;

export function Body(self: BodyProps) {
  const { model, state, send } = self;
  return (
    <section
      aria-label={`To-dos on ${model.name}`}
      className="overflow-hidden rounded-xl border border-border bg-card"
    >
      <header className="flex items-baseline justify-between gap-3 border-b border-border px-4 py-3">
        <h2 className="font-medium">{model.name}</h2>
        {state._tag === 'Ready' && (
          <span className="text-xs text-muted-foreground tabular-nums">
            {leftOf(self)} left
          </span>
        )}
      </header>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          const form = event.currentTarget;
          const title = String(new FormData(form).get('title') ?? '');
          if (title.trim() === '') return;
          send({ _tag: 'Added', title });
          form.reset();
        }}
        className="flex items-center gap-2 p-3"
      >
        <Input
          name="title"
          aria-label={`New to-do on ${model.name}`}
          placeholder="What needs doing?"
          autoComplete="off"
          disabled={state._tag !== 'Ready'}
          className="h-9 flex-1 text-base sm:text-sm"
        />
        <Button type="submit" disabled={state._tag !== 'Ready'}>
          Add
        </Button>
      </form>
      {model.problem !== null && (
        <p role="alert" className="px-4 pb-3 text-sm text-destructive">
          That didn’t go through: {model.problem}
        </p>
      )}
      <div className="border-t border-border">
        {state._tag === 'Loading' && (
          <p className="px-4 py-6 text-sm text-muted-foreground">Loading…</p>
        )}
        {state._tag === 'Failed' && (
          <div className="flex items-center justify-between gap-3 px-4 py-4">
            <p role="alert" className="text-sm text-destructive">
              Couldn’t reach {model.name}: {state.reason}
            </p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => send({ _tag: 'Retried' })}
            >
              Try again
            </Button>
          </div>
        )}
        {state._tag === 'Ready' && model.todos.length === 0 && (
          <p className="px-4 py-6 text-sm text-muted-foreground">
            Nothing to do on {model.name}.
          </p>
        )}
        {state._tag === 'Ready' && model.todos.length > 0 && (
          <ul className="divide-y divide-border">
            {model.todos.map((todo) => (
              <li key={todo.id} className="flex items-center gap-3 px-4 py-2.5">
                <Checkbox
                  checked={todo.done}
                  aria-label={
                    todo.done
                      ? `Mark ${todo.title} not done`
                      : `Mark ${todo.title} done`
                  }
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
                      ? 'flex-1 text-sm text-muted-foreground line-through'
                      : 'flex-1 text-sm'
                  }
                >
                  {todo.title}
                </span>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Remove ${todo.title}`}
                  onClick={() => send({ _tag: 'Removed', id: todo.id })}
                >
                  <XIcon aria-hidden />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
