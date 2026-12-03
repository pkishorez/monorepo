import { type DragEvent, Fragment, type ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Input } from '@kestack/web-platform/ui/components/input';
import { TITLE_MAX } from '@kestack/connect-plugin-board/api';
import { type ColumnShape, isEmpty, TITLES } from '../logic/shared/index.ts';

type BodyProps = ViewPropsOf<typeof ColumnShape> & {
  readonly cards: ReadonlyArray<{
    readonly id: string;
    readonly view: ReactNode;
  }>;
};

const EMPTY = {
  todo: 'Nothing to do yet. Add a card below.',
  doing: 'Nothing in progress. Move a card here when you start it.',
  done: 'Finished cards land here.',
};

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

export function Body(self: BodyProps) {
  const { model, props, send, cards } = self;
  const { column } = model;
  const over = (event: DragEvent<HTMLElement>) => {
    if (props.dragging === null) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'move';
    send({
      _tag: 'DraggedOver',
      before: beforeAt(event.currentTarget, event.clientY),
    });
  };
  const left = (event: DragEvent<HTMLElement>) => {
    const into = event.relatedTarget;
    if (!(into instanceof Node && event.currentTarget.contains(into)))
      send({ _tag: 'DragLeft' });
  };
  const dropped = (event: DragEvent<HTMLElement>) => {
    if (props.dragging === null) return;
    event.preventDefault();
    send({
      _tag: 'Dropped',
      before: beforeAt(event.currentTarget, event.clientY),
    });
  };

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
          {props.cards.length}
        </span>
      </header>
      <ul className="-mx-3 flex flex-col gap-2 px-3 md:min-h-0 md:overflow-y-auto">
        {isEmpty(self) && (
          <li className="rounded-lg border border-dashed border-border px-3 py-6 text-center text-caption text-muted-foreground">
            {EMPTY[column]}
          </li>
        )}
        {cards.map((card) => (
          <Fragment key={card.id}>
            {props.showsDrop && props.dropBefore === card.id && <Indicator />}
            {card.view}
          </Fragment>
        ))}
        {props.showsDrop && props.dropBefore === null && <Indicator />}
      </ul>
      <Input
        aria-label={`Add a card to ${TITLES[column]}`}
        placeholder="Add a card"
        maxLength={TITLE_MAX}
        enterKeyHint="enter"
        value={model.text}
        onValueChange={(text) => send({ _tag: 'Drafted', text })}
        onKeyDown={(event) => {
          if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
          event.preventDefault();
          send({ _tag: 'AddAsked' });
        }}
      />
    </section>
  );
}
