import { useEffect, useMemo, useRef, useState } from 'react';
import { Effect } from 'effect';
import {
  ArrowLeftIcon,
  CopyIcon,
  NotebookPenIcon,
  PinIcon,
  PinOffIcon,
  PlusIcon,
  Trash2Icon,
} from 'lucide-react';
import { Badge } from '@kestack/web-platform/ui/components/badge';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Empty,
  EmptyActions,
  EmptyDescription,
  EmptyIcon,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import { Input, Textarea } from '@kestack/web-platform/ui/components/input';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import type { Note } from '../plugin.ts';
import { useLive, useHost } from './host.ts';

const NOTE_PATH = /^\/n\/([^/]+)$/;

const SAVE_AFTER = 600;

const titleOf = (note: Pick<Note, 'title'>) =>
  note.title.trim() === '' ? 'Untitled' : note.title;

const excerptOf = (body: string) =>
  body
    .replace(/[#*_>`-]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 140);

const ago = (at: number, now: number) => {
  const minutes = Math.round((now - at) / 60_000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  return new Date(at).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
};

export function App() {
  const { state } = useHost();
  const notes = useLive((api) => api.Watch(), []);
  const open = NOTE_PATH.exec(state.path)?.[1] ?? null;
  if (notes.value === undefined)
    return (
      <div className="grid h-full place-items-center">
        {notes.failed === null ? (
          <Spinner />
        ) : (
          <p className="text-body text-muted-foreground">{notes.failed}</p>
        )}
      </div>
    );
  return open === null ? (
    <NoteList notes={notes.value} />
  ) : (
    <Editor
      key={open}
      note={notes.value.find((note) => note.id === open) ?? null}
    />
  );
}

function NoteList({ notes }: { readonly notes: ReadonlyArray<Note> }) {
  const { api, navigate, run, host } = useHost();
  const [query, setQuery] = useState('');
  const [creating, setCreating] = useState(false);
  const shown = useMemo(() => {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    return notes.filter((note) =>
      words.every((word) =>
        `${note.title}\n${note.body}`.toLowerCase().includes(word),
      ),
    );
  }, [notes, query]);
  const now = Date.now();
  const create = async () => {
    setCreating(true);
    const made = await run(Effect.result(api.Create({ title: '' })));
    setCreating(false);
    if (made._tag === 'Success') navigate(`/n/${made.success.id}`);
    else void run(host.Toast({ text: 'Could not make a note', tone: 'error' }));
  };
  return (
    <main className="mx-auto flex h-full max-w-2xl flex-col gap-6 p-4 sm:p-6">
      <header className="flex items-center justify-between gap-4">
        <h1 className="text-bar">Notes</h1>
        <Button onClick={create} disabled={creating}>
          <PlusIcon aria-hidden />
          New note
        </Button>
      </header>
      {notes.length === 0 ? (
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
            <Button onClick={create} disabled={creating}>
              Write the first note
            </Button>
          </EmptyActions>
        </Empty>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col gap-4">
          <Input
            type="search"
            placeholder="Search notes"
            value={query}
            onChange={(event) => setQuery(event.currentTarget.value)}
          />
          {shown.length === 0 ? (
            <p className="text-body text-muted-foreground">
              No note has “{query}”.
            </p>
          ) : (
            <ul className="-mx-2 flex flex-col overflow-y-auto">
              {shown.map((note) => (
                <li key={note.id}>
                  <button
                    type="button"
                    onClick={() => navigate(`/n/${note.id}`)}
                    className="flex w-full flex-col gap-1 rounded-lg px-2 py-3 text-left hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
                  >
                    <span className="flex items-center gap-2">
                      <span className="truncate text-label">
                        {titleOf(note)}
                      </span>
                      {note.pinned && <Badge variant="secondary">Pinned</Badge>}
                      <span className="ml-auto shrink-0 text-caption text-muted-foreground tabular-nums">
                        {ago(note.updatedAt, now)}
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

type Saving =
  | { readonly _tag: 'Saved' }
  | { readonly _tag: 'Saving' }
  | { readonly _tag: 'Failed'; readonly why: string }
  | { readonly _tag: 'Changed'; readonly theirs: Note };

function Editor({ note }: { readonly note: Note | null }) {
  const { api, host, navigate, run } = useHost();
  const [title, setTitle] = useState(note?.title ?? '');
  const [body, setBody] = useState(note?.body ?? '');
  const [saving, setSaving] = useState<Saving>({ _tag: 'Saved' });
  const [edits, setEdits] = useState(0);
  const base = useRef(note?.version ?? 0);
  const dirty = useRef(false);
  const latest = useRef({ id: note?.id, title, body, edits });
  latest.current = { id: note?.id, title, body, edits };
  const flying = useRef(false);
  const again = useRef(false);

  useEffect(() => {
    if (note === null || dirty.current || note.version === base.current) return;
    base.current = note.version;
    setTitle(note.title);
    setBody(note.body);
  }, [note]);

  const save = async (): Promise<void> => {
    const sent = latest.current;
    if (sent.id === undefined || !dirty.current) return;
    if (flying.current) {
      again.current = true;
      return;
    }
    flying.current = true;
    setSaving({ _tag: 'Saving' });
    const saved = await run(
      Effect.result(
        api.Save({
          id: sent.id,
          title: sent.title,
          body: sent.body,
          version: base.current,
        }),
      ),
    );
    flying.current = false;
    if (saved._tag === 'Success') {
      base.current = saved.success.version;
      if (latest.current.edits === sent.edits) {
        dirty.current = false;
        setSaving({ _tag: 'Saved' });
      }
    } else if (saved.failure._tag === 'NoteChanged') {
      again.current = false;
      setSaving({ _tag: 'Changed', theirs: saved.failure.note });
      return;
    } else
      setSaving({ _tag: 'Failed', why: 'Not saved: the Computer is away' });
    if (again.current) {
      again.current = false;
      await save();
    }
  };

  useEffect(() => {
    if (note === null || !dirty.current) return;
    const timer = setTimeout(save, SAVE_AFTER);
    return () => clearTimeout(timer);
  }, [edits]);

  useEffect(
    () => () => {
      void save();
    },
    [],
  );

  if (note === null)
    return (
      <main className="mx-auto flex max-w-2xl flex-col gap-4 p-4 sm:p-6">
        <p className="text-body text-muted-foreground">
          This note is gone: it was deleted, maybe on another device.
        </p>
        <Button variant="secondary" onClick={() => navigate('/')}>
          Back to notes
        </Button>
      </main>
    );

  const edited = (change: () => void) => {
    dirty.current = true;
    change();
    setEdits((count) => count + 1);
  };
  const useTheirs = (theirs: Note) => {
    dirty.current = false;
    base.current = theirs.version;
    setTitle(theirs.title);
    setBody(theirs.body);
    setSaving({ _tag: 'Saved' });
  };
  const keepMine = (theirs: Note) => {
    base.current = theirs.version;
    edited(() => setSaving({ _tag: 'Saving' }));
  };
  const remove = async () => {
    const sure = await run(
      host.Confirm({
        title: `Delete “${titleOf({ title })}”?`,
        body: 'It is deleted from this Computer, for every device.',
        confirm: 'Delete',
        destructive: true,
      }),
    );
    if (!sure) return;
    await run(Effect.ignore(api.Remove({ id: note.id })));
    navigate('/');
  };
  const copy = async () => {
    await run(host.Copy({ text: body }));
    await run(host.Toast({ text: 'Copied the note', tone: 'success' }));
  };

  return (
    <main className="mx-auto flex h-full max-w-2xl flex-col gap-4 p-4 sm:p-6">
      <header className="flex items-center gap-2">
        <Button
          variant="ghost"
          size="icon"
          aria-label="Back to notes"
          onClick={() => navigate('/')}
        >
          <ArrowLeftIcon aria-hidden />
        </Button>
        <span className="text-caption text-muted-foreground">
          {saving._tag === 'Saving'
            ? 'Saving…'
            : saving._tag === 'Failed'
              ? saving.why
              : saving._tag === 'Changed'
                ? 'Not saved'
                : 'Saved'}
        </span>
        <span className="ml-auto flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            aria-label={note.pinned ? 'Unpin' : 'Pin'}
            onClick={() =>
              run(Effect.ignore(api.Pin({ id: note.id, pinned: !note.pinned })))
            }
          >
            {note.pinned ? <PinOffIcon aria-hidden /> : <PinIcon aria-hidden />}
          </Button>
          <Button variant="ghost" size="icon" aria-label="Copy" onClick={copy}>
            <CopyIcon aria-hidden />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Delete"
            onClick={remove}
          >
            <Trash2Icon aria-hidden />
          </Button>
        </span>
      </header>
      {saving._tag === 'Changed' && (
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
              onClick={() => useTheirs(saving.theirs)}
            >
              Use theirs
            </Button>
            <Button size="sm" onClick={() => keepMine(saving.theirs)}>
              Keep mine
            </Button>
          </span>
        </div>
      )}
      <Input
        aria-label="Title"
        placeholder="Title"
        value={title}
        onChange={(event) => {
          const next = event.currentTarget.value;
          edited(() => setTitle(next));
        }}
      />
      <Textarea
        aria-label="Note"
        placeholder="Write in Markdown"
        className="min-h-0 flex-1 resize-none"
        value={body}
        onChange={(event) => {
          const next = event.currentTarget.value;
          edited(() => setBody(next));
        }}
      />
    </main>
  );
}
