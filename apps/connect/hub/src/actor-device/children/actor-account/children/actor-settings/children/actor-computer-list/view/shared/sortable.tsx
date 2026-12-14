import { GripVerticalIcon } from 'lucide-react';
import { motion, useMotionValue } from 'motion/react';
import {
  type DragEvent,
  type KeyboardEvent,
  type ReactNode,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { GestureProvider, GestureZone, useGesture } from '@kestack/use-gesture';
import { cn } from '@kestack/web-platform/ui/foundations';

export interface SortMoves {
  readonly handle: ReactNode;
  readonly up: (() => void) | null;
  readonly down: (() => void) | null;
}

export interface SortableProps<T> {
  readonly items: ReadonlyArray<T>;
  readonly idOf: (item: T) => string;
  readonly nameOf: (item: T) => string;
  readonly label: string;
  readonly className?: string;
  readonly itemClassName?: string;
  readonly onMove: (ids: ReadonlyArray<string>) => void;
  readonly children: (item: T, moves: SortMoves) => ReactNode;
}

const moved = (ids: ReadonlyArray<string>, id: string, to: number) => {
  const from = ids.indexOf(id);
  const at = Math.min(Math.max(to, 0), ids.length - 1);
  if (from === -1 || at === from) return ids;
  const rest = ids.filter((each) => each !== id);
  return [...rest.slice(0, at), id, ...rest.slice(at)];
};

const same = (a: ReadonlyArray<string>, b: ReadonlyArray<string>) =>
  a.length === b.length && a.every((id, index) => b[index] === id);

interface Dragged {
  readonly id: string;
  readonly from: ReadonlyArray<string>;
  readonly ids: ReadonlyArray<string>;
}

const HANDLE_CLASS =
  'flex size-11 shrink-0 cursor-grab touch-none items-center justify-center rounded-md text-muted-foreground outline-none select-none hover:bg-accent/60 focus-visible:ring-2 focus-visible:ring-ring active:cursor-grabbing';

function Handle({
  id,
  name,
  onKey,
  onDragStart,
  onDragEnd,
  onTouchStart,
  onTouchMove,
  onTouchEnd,
}: {
  readonly id: string;
  readonly name: string;
  readonly onKey: (event: KeyboardEvent<HTMLButtonElement>) => void;
  readonly onDragStart: (event: DragEvent<HTMLButtonElement>) => void;
  readonly onDragEnd: () => void;
  readonly onTouchStart: (row: HTMLElement | null) => void;
  readonly onTouchMove: (dy: number) => void;
  readonly onTouchEnd: () => void;
}) {
  const zone = useRef<HTMLDivElement>(null);
  useGesture({
    captures: () => true,
    onStart: (pointers) => {
      const first = [...pointers.values()][0];
      if (first === undefined) return;
      onTouchStart(zone.current?.closest('li') ?? null);
      first.dy.on('change', onTouchMove);
    },
    onEnd: () => onTouchEnd(),
  });
  return (
    <div ref={zone} className="contents">
      <button
        type="button"
        draggable
        data-sort-handle={id}
        aria-label={`Move ${name}`}
        aria-roledescription="sortable"
        onKeyDown={onKey}
        onDragStart={onDragStart}
        onDragEnd={onDragEnd}
        className={HANDLE_CLASS}
      >
        <GripVerticalIcon aria-hidden className="size-4" />
      </button>
    </div>
  );
}

function Zoned(props: Parameters<typeof Handle>[0]) {
  return (
    <GestureZone trapped className="shrink-0">
      <Handle {...props} />
    </GestureZone>
  );
}

export function Sortable<T>({
  items,
  idOf,
  nameOf,
  label,
  className,
  itemClassName,
  onMove,
  children,
}: SortableProps<T>) {
  const given = items.map(idOf);
  const [dragged, setDragged] = useState<Dragged | null>(null);
  const [said, setSaid] = useState('');
  const focusing = useRef<string | null>(null);
  const height = useRef(0);
  const follow = useMotionValue(0);
  const ids = dragged?.ids ?? given;
  const byId = new Map(items.map((item) => [idOf(item), item]));
  const shown = ids.flatMap((id) => {
    const item = byId.get(id);
    return item === undefined ? [] : [item];
  });

  useLayoutEffect(() => {
    const id = focusing.current;
    if (id === null) return;
    focusing.current = null;
    document
      .querySelector<HTMLElement>(`[data-sort-handle="${CSS.escape(id)}"]`)
      ?.focus();
  });

  const commit = (next: ReadonlyArray<string>) => {
    if (!same(next, given)) onMove(next);
  };

  const moveTo = (id: string, to: number) => {
    const next = moved(given, id, to);
    if (same(next, given)) return;
    focusing.current = id;
    const item = byId.get(id);
    if (item !== undefined)
      setSaid(`${nameOf(item)}, ${next.indexOf(id) + 1} of ${next.length}`);
    onMove(next);
  };

  const end = () => {
    if (dragged !== null) commit(dragged.ids);
    setDragged(null);
    follow.set(0);
  };

  return (
    <GestureProvider>
      <ul aria-label={label} className={className}>
        {shown.map((item) => {
          const id = idOf(item);
          const at = given.indexOf(id);
          const lifted = dragged?.id === id;
          const handle = (
            <Zoned
              id={id}
              name={nameOf(item)}
              onKey={(event) => {
                if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
                  event.preventDefault();
                  moveTo(id, at + (event.key === 'ArrowUp' ? -1 : 1));
                }
              }}
              onDragStart={(event) => {
                event.dataTransfer.effectAllowed = 'move';
                event.dataTransfer.setData('text/plain', id);
                const row = event.currentTarget.closest('li');
                if (row !== null) event.dataTransfer.setDragImage(row, 24, 24);
                setDragged({ id, from: given, ids: given });
              }}
              onDragEnd={end}
              onTouchStart={(row) => {
                height.current = row?.offsetHeight ?? 56;
                setDragged({ id, from: given, ids: given });
              }}
              onTouchMove={(dy) =>
                setDragged((now) => {
                  if (now === null) return now;
                  const start = now.from.indexOf(now.id);
                  const step = Math.round(dy / (height.current || 56));
                  const next = moved(now.from, now.id, start + step);
                  follow.set(
                    dy - (next.indexOf(now.id) - start) * height.current,
                  );
                  return same(next, now.ids) ? now : { ...now, ids: next };
                })
              }
              onTouchEnd={end}
            />
          );
          return (
            <motion.li
              key={id}
              layout={dragged !== null && !lifted ? 'position' : false}
              transition={{ type: 'spring', visualDuration: 0.2, bounce: 0 }}
              style={lifted ? { y: follow } : {}}
              onDragOver={(event) => {
                if (dragged === null) return;
                event.preventDefault();
                const to = dragged.ids.indexOf(id);
                setDragged((now) =>
                  now === null
                    ? now
                    : { ...now, ids: moved(now.ids, now.id, to) },
                );
              }}
              onDrop={(event) => event.preventDefault()}
              className={cn(
                itemClassName,
                lifted && 'relative z-10 shadow-lg ring-1 ring-border/60',
              )}
            >
              {children(item, {
                handle,
                up: at > 0 ? () => moveTo(id, at - 1) : null,
                down: at < given.length - 1 ? () => moveTo(id, at + 1) : null,
              })}
            </motion.li>
          );
        })}
      </ul>
      <p aria-live="polite" className="sr-only">
        {said}
      </p>
    </GestureProvider>
  );
}
