import type { KeyboardEvent } from 'react';
import {
  ArrowDownIcon,
  ArrowLeftIcon,
  ArrowRightIcon,
  ArrowUpIcon,
  Trash2Icon,
} from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Input } from '@kestack/web-platform/ui/components/input';
import { TITLE_MAX } from '@kestack/connect-plugin-board/api';
import { TITLES } from '../../../logic/shared/index.ts';
import {
  type CardShape,
  neighbours,
  shortened,
} from '../logic/shared/index.ts';

type BodyProps = ViewPropsOf<typeof CardShape>;

export function Body(self: BodyProps) {
  const { model, props, send } = self;
  const { title } = props;
  const { previous, next } = neighbours(props.column);
  const keyed = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === 'Enter') {
      event.preventDefault();
      send({ _tag: 'EditSaved' });
    } else if (event.key === 'Escape') {
      event.preventDefault();
      send({ _tag: 'EditCancelled' });
    }
  };

  return (
    <li
      data-card={model.id}
      draggable={!model.editing}
      onDragStart={(event) => {
        event.dataTransfer.setData('text/plain', model.id);
        event.dataTransfer.effectAllowed = 'move';
        send({ _tag: 'DragStarted' });
      }}
      onDragEnd={() => send({ _tag: 'DragEnded' })}
      className={`flex flex-col gap-1 rounded-lg border border-border bg-background p-3 pb-1 transition-opacity duration-150 ease-out ${
        model.editing ? '' : 'cursor-grab active:cursor-grabbing'
      } ${props.dragging ? 'opacity-40' : ''}`}
    >
      {model.editing ? (
        <Input
          aria-label="Card title"
          autoFocus
          maxLength={TITLE_MAX}
          value={model.draft}
          onValueChange={(draft) => send({ _tag: 'Drafted', title: draft })}
          onKeyDown={keyed}
          onFocus={(event) => event.currentTarget.select()}
          onBlur={() => send({ _tag: 'EditSaved' })}
        />
      ) : (
        <button
          type="button"
          onClick={() => send({ _tag: 'EditStarted' })}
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
            onClick={() => send({ _tag: 'MoveAsked', column: previous })}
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
            onClick={() => send({ _tag: 'MoveAsked', column: next })}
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
          onClick={() => send({ _tag: 'RemoveAsked' })}
        >
          <Trash2Icon aria-hidden />
        </Button>
      </div>
    </li>
  );
}
