import { useState } from 'react';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import { type Card, type Column, COLUMNS } from '../plugin.ts';
import { useCalls } from './calls.ts';
import { BoardColumn } from './column.tsx';
import { arranged, isStill, type Move } from './moves.ts';
import { useLive, useSandbox } from './sandbox.ts';

interface Drop {
  readonly column: Column;
  readonly before: string | null;
}

export function App() {
  const cards = useLive((api) => api.Watch(), []);
  if (cards.value === undefined)
    return (
      <div className="grid h-full place-items-center">
        {cards.failed === null ? (
          <Spinner />
        ) : (
          <p className="text-body text-muted-foreground">{cards.failed}</p>
        )}
      </div>
    );
  return <Board cards={cards.value} />;
}

function Board({ cards }: { readonly cards: ReadonlyArray<Card> }) {
  const { state } = useSandbox();
  const { api, attempt } = useCalls();
  const [moving, setMoving] = useState<Move | null>(null);
  const [dragging, setDragging] = useState<string | null>(null);
  const [drop, setDrop] = useState<Drop | null>(null);
  const shown = moving === null ? cards : arranged(cards, moving);

  const move = async (id: string, column: Column, before: string | null) => {
    const wanted = { id, column, before };
    if (isStill(shown, wanted)) return;
    setMoving(wanted);
    await attempt(api.Move(wanted), 'Could not move the card.');
    setMoving((now) => (now === wanted ? null : now));
  };
  const dragged = (id: string | null) => {
    setDragging(id);
    if (id === null) setDrop(null);
  };
  const dropAt = (column: Column) => (before: string | null | undefined) =>
    setDrop((now) =>
      before === undefined
        ? now?.column === column
          ? null
          : now
        : now?.column === column && now.before === before
          ? now
          : { column, before },
    );
  const showsDrop = (column: Column) =>
    drop === null ||
    drop.column !== column ||
    dragging === null ||
    isStill(shown, { id: dragging, ...drop })
      ? undefined
      : drop.before;

  return (
    <main className="flex h-full flex-col gap-6 overflow-y-auto p-4 sm:p-6 md:overflow-hidden">
      <header className="flex items-baseline gap-2">
        <h1 className="text-bar">Board</h1>
        <span className="truncate text-caption text-muted-foreground">
          on {state.computer.name}
        </span>
      </header>
      <div className="grid items-start gap-4 md:min-h-0 md:flex-1 md:grid-cols-3 md:grid-rows-[minmax(0,1fr)]">
        {COLUMNS.map((column) => (
          <BoardColumn
            key={column}
            column={column}
            cards={shown.filter((card) => card.column === column)}
            dragging={dragging}
            dropBefore={showsDrop(column)}
            onDrag={dragged}
            onDropAt={dropAt(column)}
            onMove={move}
          />
        ))}
      </div>
    </main>
  );
}
