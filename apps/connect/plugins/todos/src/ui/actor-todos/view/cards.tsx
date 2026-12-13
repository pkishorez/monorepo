import { Effect } from 'effect';
import { CheckIcon, CircleIcon } from 'lucide-react';
import { type AnyCard, Card, Plugin } from '@kestack/connect-plugin/ui';
import { clearDone, removeTodo, type Todo } from '../../../actions.ts';
import { TodosPlugin } from '../../../plugin.ts';

const todos = Plugin.client(TodosPlugin);

const listOn = (computer: string) =>
  Effect.map(todos.on(computer).list_todos(), (list) => list.todos);

const added = (at: number) =>
  new Date(at).toLocaleDateString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });

function Line({ todo }: { readonly todo: Todo }) {
  const Mark = todo.done ? CheckIcon : CircleIcon;
  return (
    <li className="flex items-start gap-2.5 py-1">
      <Mark
        aria-hidden
        strokeWidth={2}
        className="mt-1 size-4 shrink-0 text-muted-foreground"
      />
      <span className="min-w-0 flex-1">
        <span className="block text-body text-pretty wrap-anywhere">
          {todo.title}
        </span>
        <span className="block text-caption text-muted-foreground">
          {todo.done ? 'Done' : 'Not done'} · added {added(todo.createdAt)}
        </span>
      </span>
    </li>
  );
}

const removeCard = Card.for(removeTodo, {
  load: ({ id }, { computer }) =>
    Effect.map(
      listOn(computer),
      (list) => list.find((todo) => todo.id === id) ?? null,
    ),
  render: ({ data }) =>
    data === null ? (
      <p className="text-body text-muted-foreground">
        This to-do is no longer on the list.
      </p>
    ) : (
      <ul aria-label="To-do to remove">
        <Line todo={data} />
      </ul>
    ),
});

const clearCard = Card.for(clearDone, {
  load: (_, { computer }) =>
    Effect.map(listOn(computer), (list) => list.filter((todo) => todo.done)),
  render: ({ data }) =>
    data.length === 0 ? (
      <p className="text-body text-muted-foreground">
        No to-do is done, so nothing would go.
      </p>
    ) : (
      <ul aria-label="Done to-dos to remove">
        {data.map((todo) => (
          <Line key={todo.id} todo={todo} />
        ))}
      </ul>
    ),
});

export const cards: ReadonlyArray<AnyCard> = [removeCard, clearCard];
