import { AnimatePresence } from 'motion/react';
import { useRef } from 'react';
import type { Shown } from '../logic/shared/index.ts';
import { Row } from './row.tsx';

const PENDING = 'pending-';

interface Kept {
  readonly key: string;
  readonly title: string;
}

const useSteadyKeys = (todos: ReadonlyArray<Shown>) => {
  const known = useRef(new Map<string, Kept>());
  const seen = known.current;
  const gone = [...seen].filter(
    ([id]) =>
      id.includes(`|${PENDING}`) && !todos.some((todo) => todo.id === id),
  );
  const next = new Map<string, Kept>();
  for (const todo of todos) {
    const swapped =
      seen.has(todo.id) || todo.todo.startsWith(PENDING)
        ? undefined
        : gone.find(([, kept]) => kept.title === todo.title);
    if (swapped !== undefined) gone.splice(gone.indexOf(swapped), 1);
    next.set(todo.id, {
      key: seen.get(todo.id)?.key ?? swapped?.[1].key ?? todo.id,
      title: todo.title,
    });
  }
  known.current = next;
  return (todo: Shown) => next.get(todo.id)?.key ?? todo.id;
};

export function Todos({
  label,
  todos,
  returned,
  onMark,
  onRemove,
}: {
  readonly label: string;
  readonly todos: ReadonlyArray<Shown>;
  readonly returned: number;
  readonly onMark: (id: string, done: boolean) => void;
  readonly onRemove: (id: string) => void;
}) {
  const keyOf = useSteadyKeys(todos);
  return (
    <ul aria-label={label} className="-mx-2 flex flex-col">
      <AnimatePresence initial={false} mode="popLayout">
        {todos.map((todo) => (
          <Row
            key={keyOf(todo)}
            todo={todo}
            returned={returned}
            onMark={(done) => onMark(todo.id, done)}
            onRemove={() => onRemove(todo.id)}
          />
        ))}
      </AnimatePresence>
    </ul>
  );
}
