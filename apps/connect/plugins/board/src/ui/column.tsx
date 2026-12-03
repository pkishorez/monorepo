import {
  type DragEvent,
  Fragment,
  type KeyboardEvent,
  useRef,
  useState,
} from 'react';
import { Input } from '@kestack/web-platform/ui/components/input';
import { type Card, type Column, TITLE_MAX } from '../plugin.ts';
import { useCalls } from './calls.ts';
import { CardItem } from './card.tsx';
import { EMPTY, TITLES } from './moves.ts';

const beforeAt = (list: HTMLElement, y: number): string | null => {
  for (const card of list.querySelectorAll<HTMLElement>('[data-card]')) {
    const { top, height } = card.getBoundingClientRect();
    if (y < top + height / 2) return card.dataset.card ?? null;
  }
  return null;
};

function Indicator() {
  return <li aria-hidden className="h-0.5 rounded-full bg-primary" />;
}

export function BoardColumn({
  column,
  cards,
  dragging,
  dropBefore,
  onDrag,
  onDropAt,
  onMove,
}: {
  readonly column: Column;
  readonly cards: ReadonlyArray<Card>;
  readonly dragging: string | null;
  readonly dropBefore: string | null | undefined;
  readonly onDrag: (id: string | null) => void;
  readonly onDropAt: (before: string | null | undefined) => void;
  readonly onMove: (
    id: string,
    column: Column,
    before: string | null,
  ) => Promise<void>;
}) {
  const list = useRef<HTMLUListElement>(null);
  const over = (event: DragEvent<HTMLElement>) => {
    if (dragging === null || list.current === null) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    onDropAt(beforeAt(list.current, event.clientY));
  };
  const left = (event: DragEvent<HTMLElement>) => {
    const into = event.relatedTarget;
    if (!(into instanceof Node && event.currentTarget.contains(into)))
      onDropAt(undefined);
  };
  const dropped = (event: DragEvent<HTMLElement>) => {
    if (dragging === null || list.current === null) return;
    event.preventDefault();
    const before = beforeAt(list.current, event.clientY);
    onDrag(null);
    void onMove(dragging, column, before);
  };
  const showing = dropBefore !== undefined;

  return (
    <section
      aria-labelledby={`column-${column}`}
      onDragOver={over}
      onDragLeave={left}
      onDrop={dropped}
      className="flex flex-col gap-4 rounded-xl bg-muted p-3 md:max-h-full md:min-h-0"
    >
      <header className="flex items-baseline gap-2 px-1">
        <h2 id={`column-${column}`} className="text-label">
          {TITLES[column]}
        </h2>
        <span className="text-caption text-muted-foreground tabular-nums">
          {cards.length}
        </span>
      </header>
      <ul
        ref={list}
        className="-mx-3 flex flex-col gap-2 px-3 md:min-h-0 md:overflow-y-auto"
      >
        {cards.length === 0 && !showing && (
          <li className="rounded-lg border border-dashed border-border px-3 py-6 text-center text-caption text-muted-foreground">
            {EMPTY[column]}
          </li>
        )}
        {cards.map((card) => (
          <Fragment key={card.id}>
            {dropBefore === card.id && <Indicator />}
            <CardItem
              card={card}
              dragging={dragging === card.id}
              onDrag={onDrag}
              onMove={(to) => onMove(card.id, to, null)}
            />
          </Fragment>
        ))}
        {dropBefore === null && <Indicator />}
      </ul>
      <AddCard column={column} />
    </section>
  );
}

function AddCard({ column }: { readonly column: Column }) {
  const { api, attempt } = useCalls();
  const [text, setText] = useState('');
  const keyed = async (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
    event.preventDefault();
    const title = text.trim();
    if (title === '') return;
    setText('');
    const added = await attempt(
      api.Add({ title, column }),
      'Could not add the card.',
    );
    if (!added) setText((now) => (now === '' ? title : now));
  };
  return (
    <Input
      aria-label={`Add a card to ${TITLES[column]}`}
      placeholder="Add a card"
      maxLength={TITLE_MAX}
      enterKeyHint="enter"
      value={text}
      onValueChange={(value) => setText(value)}
      onKeyDown={keyed}
    />
  );
}
