import { NotebookPenIcon, PlusIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Badge } from '@kestack/web-platform/ui/components/badge';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Empty,
  EmptyActions,
  EmptyDescription,
  EmptyIcon,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import { Input } from '@kestack/web-platform/ui/components/input';
import { titleOf } from '../../../logic/shared/index.ts';
import {
  agoOf,
  excerptOf,
  type NoteListShape,
  nowOf,
  shownOf,
} from '../logic/shared/index.ts';

type BodyProps = ViewPropsOf<typeof NoteListShape>;

export function Body(self: BodyProps) {
  const { model, props, send } = self;
  const shown = shownOf(self);
  const now = nowOf(self);
  const create = () => send({ _tag: 'CreateAsked' });
  return (
    <main className="mx-auto flex h-full max-w-2xl flex-col gap-6 p-4 sm:p-6">
      <header className="flex items-center justify-between gap-4">
        <h1 className="text-bar">Notes</h1>
        <Button onClick={create} disabled={model.creating}>
          <PlusIcon aria-hidden />
          New note
        </Button>
      </header>
      {props.notes.length === 0 ? (
        <Empty>
          <EmptyIcon>
            <NotebookPenIcon />
          </EmptyIcon>
          <EmptyTitle>No notes yet</EmptyTitle>
          <EmptyDescription>
            Notes live on this Computer and show on every device you open
            Connect on.
          </EmptyDescription>
          <EmptyActions>
            <Button onClick={create} disabled={model.creating}>
              Write the first note
            </Button>
          </EmptyActions>
        </Empty>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col gap-4">
          <Input
            type="search"
            placeholder="Search notes"
            value={model.query}
            onChange={(event) =>
              send({ _tag: 'Searched', query: event.currentTarget.value })
            }
          />
          {shown.length === 0 ? (
            <p className="text-body text-muted-foreground">
              No note has “{model.query}”.
            </p>
          ) : (
            <ul className="-mx-2 flex flex-col overflow-y-auto">
              {shown.map((note) => (
                <li key={note.id}>
                  <button
                    type="button"
                    onClick={() => send({ _tag: 'Opened', id: note.id })}
                    className="flex w-full flex-col gap-1 rounded-lg px-2 py-3 text-left hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    <span className="flex items-center gap-2">
                      <span className="truncate text-label">
                        {titleOf(note)}
                      </span>
                      {note.pinned && <Badge variant="secondary">Pinned</Badge>}
                      <span className="ml-auto shrink-0 text-caption text-muted-foreground tabular-nums">
                        {agoOf(note.updatedAt, now)}
                      </span>
                    </span>
                    {note.body.trim() !== '' && (
                      <span className="line-clamp-2 text-body text-muted-foreground">
                        {excerptOf(note.body)}
                      </span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </main>
  );
}
