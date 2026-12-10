import { AnimatePresence } from 'motion/react';
import type { Shown } from '../logic/shared/index.ts';
import { Row } from './row.tsx';

export function Todos({
  label,
  todos,
  onMark,
  onRemove,
}: {
  readonly label: string;
  readonly todos: ReadonlyArray<Shown>;
  readonly onMark: (id: string, done: boolean) => void;
  readonly onRemove: (id: string) => void;
}) {
  return (
    <ul aria-label={label} className="-mx-2 flex flex-col">
      <AnimatePresence initial={false} mode="popLayout">
        {todos.map((todo) => (
          <Row
            key={todo.id}
            todo={todo}
            onMark={(done) => onMark(todo.id, done)}
            onRemove={() => onRemove(todo.id)}
          />
        ))}
      </AnimatePresence>
    </ul>
  );
}
