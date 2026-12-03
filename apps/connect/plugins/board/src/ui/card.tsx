import { type KeyboardEvent, useRef, useState } from 'react';
import {
  ArrowDownIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  ArrowUpIcon,
  Trash2Icon,
} from 'lucide-react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Input } from '@kestack/web-platform/ui/components/input';
import { type Card, type Column, TITLE_MAX } from '../plugin.ts';
import { useCalls } from './calls.ts';
import { neighbours, shortened, TITLES } from './moves.ts';

export function CardItem({
  card,
  dragging,
  onDrag,
  onMove,
}: {
  readonly card: Card;
  readonly dragging: boolean;
  readonly onDrag: (id: string | null) => void;
  readonly onMove: (column: Column) => Promise<void>;
}) {
  const { api, host, run, attempt } = useCalls();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(card.title);
  const [renamed, setRenamed] = useState<string | null>(null);
  const settled = useRef(false);
  const { previous, next } = neighbours(card.column);
  const title = renamed ?? card.title;

  const edit = () => {
    settled.current = false;
    setDraft(title);
    setEditing(true);
  };
  const save = async () => {
    if (settled.current) return;
    settled.current = true;
    setEditing(false);
    const wanted = draft.trim();
    if (wanted === '' || wanted === card.title) return;
    setRenamed(wanted);
    await attempt(
      api.Rename({ id: card.id, title: wanted }),
      'Could not rename the card.',
    );
    setRenamed(null);
  };
  const cancel = () => {
    settled.current = true;
    setEditing(false);
  };
  const keyed = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === 'Enter') {
      event.preventDefault();
      void save();
    } else if (event.key === 'Escape') {
      event.preventDefault();
      cancel();
    }
  };
  const remove = async () => {
    const sure = await run(
      host.Confirm({
        title: `Delete “${shortened(title, 80)}”?`,
        body: 'The card is deleted from this board, on every device.',
        confirm: 'Delete card',
        destructive: true,
      }),
    );
    if (sure)
      await attempt(api.Remove({ id: card.id }), 'Could not delete the card.');
  };

  return (
    <li
      data-card={card.id}
      draggable={!editing}
      onDragStart={(event) => {
        event.dataTransfer.setData('text/plain', card.id);
        event.dataTransfer.effectAllowed = 'move';
        onDrag(card.id);
      }}
      onDragEnd={() => onDrag(null)}
      className={`flex flex-col gap-1 rounded-lg border border-border bg-background p-3 pb-1 transition-opacity duration-150 ease-out ${
        editing ? '' : 'cursor-grab active:cursor-grabbing'
      } ${dragging ? 'opacity-40' : ''}`}
    >
      {editing ? (
        <Input
          aria-label="Card title"
          autoFocus
          maxLength={TITLE_MAX}
          value={draft}
          onValueChange={(value) => setDraft(value)}
          onKeyDown={keyed}
          onFocus={(event) => event.currentTarget.select()}
          onBlur={() => void save()}
        />
      ) : (
        <button
          type="button"
          onClick={edit}
          aria-label={`Rename “${title}”`}
          className="-mx-1 rounded-md px-1 py-0.5 text-left text-body break-words hover:bg-foreground/5 focus-visible:outline-2 focus-visible:outline-ring"
        >
          {title}
        </button>
      )}
      <div className="flex items-center">
        {previous !== null && (
          <Button
            variant="quiet"
            size="icon-sm"
            flush="start"
            aria-label={`Move to ${TITLES[previous]}`}
            onClick={() => onMove(previous)}
          >
            <ArrowUpIcon aria-hidden className="md:hidden" />
            <ArrowLeftIcon aria-hidden className="hidden md:block" />
          </Button>
        )}
        {next !== null && (
          <Button
            variant="quiet"
            size="icon-sm"
            {...(previous === null ? { flush: 'start' as const } : {})}
            aria-label={`Move to ${TITLES[next]}`}
            onClick={() => onMove(next)}
          >
            <ArrowDownIcon aria-hidden className="md:hidden" />
            <ArrowRightIcon aria-hidden className="hidden md:block" />
          </Button>
        )}
        <Button
          variant="quiet"
          size="icon-sm"
          flush="end"
          className="ml-auto"
          aria-label={`Delete “${shortened(title, 80)}”`}
          onClick={remove}
        >
          <Trash2Icon aria-hidden />
        </Button>
      </div>
    </li>
  );
}
