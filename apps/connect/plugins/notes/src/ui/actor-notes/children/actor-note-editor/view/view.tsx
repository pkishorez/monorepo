import {
  ArrowLeftIcon,
  CopyIcon,
  PinIcon,
  PinOffIcon,
  Trash2Icon,
} from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Input, Textarea } from '@kestack/web-platform/ui/components/input';
import {
  draftOf,
  type NoteEditorShape,
  statusOf,
} from '../logic/shared/index.ts';

type BodyProps = ViewPropsOf<typeof NoteEditorShape>;

export function Body(self: BodyProps) {
  const { model, props, send } = self;
  if (!props.shown) return null;
  const back = () => send({ _tag: 'BackAsked' });
  if (props.note === null)
    return (
      <main className="mx-auto flex max-w-2xl flex-col gap-4 p-4 sm:p-6">
        <p className="text-body text-muted-foreground">
          This note is gone: it was deleted, maybe on another device.
        </p>
        <Button variant="secondary" onClick={back}>
          Back to notes
        </Button>
      </main>
    );
  const { pinned } = props.note;
  const draft = draftOf(self);
  return (
    <main className="mx-auto flex h-full max-w-2xl flex-col gap-4 p-4 sm:p-6">
      <header className="flex items-center gap-2">
        <Button
          variant="ghost"
          size="icon"
          aria-label="Back to notes"
          onClick={back}
        >
          <ArrowLeftIcon aria-hidden />
        </Button>
        <span className="text-caption text-muted-foreground">
          {statusOf(self)}
        </span>
        <span className="ml-auto flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            aria-label={pinned ? 'Unpin' : 'Pin'}
            onClick={() => send({ _tag: 'PinAsked' })}
          >
            {pinned ? <PinOffIcon aria-hidden /> : <PinIcon aria-hidden />}
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Copy"
            onClick={() => send({ _tag: 'CopyAsked' })}
          >
            <CopyIcon aria-hidden />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Delete"
            onClick={() => send({ _tag: 'DeleteAsked' })}
          >
            <Trash2Icon aria-hidden />
          </Button>
        </span>
      </header>
      {model.saving._tag === 'Changed' && (
        <div
          role="status"
          className="flex flex-col gap-2 rounded-lg border border-border bg-muted p-3 sm:flex-row sm:items-center"
        >
          <p className="text-body">
            This note changed on another device while you wrote.
          </p>
          <span className="flex gap-2 sm:ml-auto">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => send({ _tag: 'TheirsUsed' })}
            >
              Use theirs
            </Button>
            <Button size="sm" onClick={() => send({ _tag: 'MineKept' })}>
              Keep mine
            </Button>
          </span>
        </div>
      )}
      <Input
        aria-label="Title"
        placeholder="Title"
        value={draft.title}
        onChange={(event) =>
          send({ _tag: 'TitleTyped', title: event.currentTarget.value })
        }
      />
      <Textarea
        aria-label="Note"
        placeholder="Write in Markdown"
        className="min-h-0 flex-1 resize-none"
        value={draft.body}
        onChange={(event) =>
          send({ _tag: 'BodyTyped', body: event.currentTarget.value })
        }
      />
    </main>
  );
}
