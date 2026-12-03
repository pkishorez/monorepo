import { describe, expect, it } from 'vitest';
import { init, updates } from '../logic/updates.ts';
import {
  draftOf,
  isSettled,
  needsFlush,
  statusOf,
  waitKeys,
} from '../logic/shared/index.ts';

const note = (version: number, body = '') => ({
  id: 'a',
  title: 'Plan',
  body,
  pinned: false,
  version,
  createdAt: 1,
  updatedAt: 1,
});

type Data = Parameters<typeof draftOf>[0];

const opened = (version = 1): Data =>
  ({
    ...init({ id: 'a', note: note(version) }),
    props: { note: note(version), shown: true },
  }) as unknown as Data;

const after = (data: Data, change: { model?: object }): Data =>
  ({ ...data, model: { ...data.model, ...change.model } }) as Data;

const send = (data: Data, message: { _tag: string }) => {
  const rule = (updates as Record<string, (m: object, d: Data) => object>)[
    message._tag
  ]!;
  const result = rule(message, data) as {
    model?: object;
    command?: { name: string; args: unknown };
    emit?: unknown;
  };
  return { data: after(data, result), ...result };
};

describe('what the editor shows', () => {
  it('takes a newer version from elsewhere while nothing is unsaved', () => {
    const data = {
      ...opened(),
      props: { note: note(2, 'theirs'), shown: true },
    };
    expect(draftOf(data as Data)).toEqual({
      title: 'Plan',
      body: 'theirs',
      base: 2,
    });
  });

  it('keeps its own text while it has something unsaved', () => {
    const typed = send(opened(), { _tag: 'BodyTyped', body: 'mine' } as never);
    const data = {
      ...typed.data,
      props: { note: note(2, 'theirs'), shown: true },
    };
    expect(draftOf(data as Data).body).toBe('mine');
  });
});

describe('saving one at a time', () => {
  it('saves a moment after the last edit, from the version it started from', () => {
    const typed = send(opened(), {
      _tag: 'TitleTyped',
      title: 'Plans',
    } as never);
    expect(typed.emit).toEqual([{ _tag: 'Edited' }]);
    expect(waitKeys(typed.data)).toEqual(['1']);
    expect(statusOf(typed.data)).toBe('Saved');
    const due = send(typed.data, { _tag: 'TypingPaused' });
    expect(due.command).toMatchObject({
      name: 'save',
      args: { id: 'a', title: 'Plans', body: '', version: 1, edits: 1 },
    });
    expect(statusOf(due.data)).toBe('Saving…');
    const saved = send(due.data, {
      _tag: 'SaveEnded',
      edits: 1,
      outcome: { _tag: 'Saved', version: 2 },
    } as never);
    expect(saved.data.model).toMatchObject({
      dirty: false,
      base: 2,
      sending: null,
    });
    expect(statusOf(saved.data)).toBe('Saved');
  });

  it('saves again after the one in flight when more was written meanwhile', () => {
    const typed = send(opened(), { _tag: 'BodyTyped', body: 'a' } as never);
    const due = send(typed.data, { _tag: 'TypingPaused' });
    const more = send(due.data, { _tag: 'BodyTyped', body: 'ab' } as never);
    expect(more.emit).toEqual([]);
    const held = send(more.data, { _tag: 'TypingPaused' });
    expect(held.command).toBeUndefined();
    expect(held.data.model).toMatchObject({ again: true });
    const saved = send(held.data, {
      _tag: 'SaveEnded',
      edits: 1,
      outcome: { _tag: 'Saved', version: 2 },
    } as never);
    expect(saved.command).toMatchObject({
      name: 'save',
      args: { body: 'ab', version: 2, edits: 2 },
    });
    expect(saved.data.model).toMatchObject({ dirty: true, again: false });
  });

  it('stops and asks when another device saved first', () => {
    const typed = send(opened(), { _tag: 'BodyTyped', body: 'mine' } as never);
    const due = send(typed.data, { _tag: 'TypingPaused' });
    const changed = send(due.data, {
      _tag: 'SaveEnded',
      edits: 1,
      outcome: { _tag: 'Changed', note: note(2, 'theirs') },
    } as never);
    expect(statusOf(changed.data)).toBe('Not saved');
    const theirs = send(changed.data, { _tag: 'TheirsUsed' });
    expect(theirs.data.model).toMatchObject({
      dirty: false,
      base: 2,
      body: 'theirs',
    });
    const mine = send(changed.data, { _tag: 'MineKept' });
    expect(mine.data.model).toMatchObject({
      dirty: true,
      base: 2,
      body: 'mine',
      edits: 2,
    });
    expect(statusOf(mine.data)).toBe('Saving…');
  });

  it('says the Computer is away when a save cannot reach it', () => {
    const typed = send(opened(), { _tag: 'BodyTyped', body: 'mine' } as never);
    const due = send(typed.data, { _tag: 'TypingPaused' });
    const failed = send(due.data, {
      _tag: 'SaveEnded',
      edits: 1,
      outcome: { _tag: 'Failed' },
    } as never);
    expect(statusOf(failed.data)).toBe('Not saved: the Computer is away');
    expect(failed.data.model).toMatchObject({ dirty: true });
  });
});

describe('a note left', () => {
  const hidden = (data: Data) =>
    ({ ...data, props: { ...data.props, shown: false } }) as Data;

  it('saves at once what it had not saved, then settles', () => {
    const typed = send(opened(), { _tag: 'BodyTyped', body: 'mine' } as never);
    expect(needsFlush(hidden(typed.data))).toBe(true);
    expect(isSettled(hidden(typed.data))).toBe(false);
    expect(waitKeys(hidden(typed.data))).toEqual([]);
    const due = send(hidden(typed.data), { _tag: 'NoteLeft' });
    expect(needsFlush(due.data)).toBe(false);
    expect(isSettled(due.data)).toBe(false);
    const saved = send(due.data, {
      _tag: 'SaveEnded',
      edits: 1,
      outcome: { _tag: 'Saved', version: 2 },
    } as never);
    expect(isSettled(saved.data)).toBe(true);
  });

  it('settles at once with nothing to save, or once another device saved first', () => {
    expect(isSettled(hidden(opened()))).toBe(true);
    const typed = send(opened(), { _tag: 'BodyTyped', body: 'mine' } as never);
    const due = send(typed.data, { _tag: 'TypingPaused' });
    const changed = send(due.data, {
      _tag: 'SaveEnded',
      edits: 1,
      outcome: { _tag: 'Changed', note: note(2) },
    } as never);
    expect(isSettled(hidden(changed.data))).toBe(true);
  });
});
