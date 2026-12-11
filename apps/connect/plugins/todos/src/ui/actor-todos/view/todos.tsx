import { AnimatePresence } from 'motion/react';
import type { Shown } from '../logic/shared/index.ts';
import { Row } from './row.tsx';

export function Todos({
  label,
  todos,
  online,
  onMark,
  onRemove,
  onRetry,
}: {
  readonly label: string;
  readonly todos: ReadonlyArray<Shown>;
  readonly online: boolean;
  readonly onMark: (id: string, done: boolean) => void;
  readonly onRemove: (todo: Shown) => void;
  readonly onRetry: (todo: Shown) => void;
}) {
  return (
    <ul aria-label={label} className="-mx-2 flex flex-col">
      <AnimatePresence initial={false} mode="popLayout">
        {todos.map((todo) => (
          <Row
            key={todo.id}
            todo={todo}
            online={online}
            onMark={(done) => onMark(todo.id, done)}
            onRemove={() => onRemove(todo)}
            onRetry={() => onRetry(todo)}
          />
        ))}
      </AnimatePresence>
    </ul>
  );
}
