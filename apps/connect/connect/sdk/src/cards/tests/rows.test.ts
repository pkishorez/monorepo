import { Schema } from 'effect';
import { expect, it, vi } from 'vitest';
import {
  collection,
  defineAppContract,
  mutation,
} from '../../app-contract/index.ts';
import { Note } from '../../tests/fixture.ts';
import { cardRows } from '../rows.ts';
import type { Row } from '../rows.ts';

const contract = defineAppContract({
  Notes: collection({
    entity: Note,
    mcp: 'The notes.',
    card: ({ text }) => ({ title: text }),
  }),
  Rewrite: mutation({
    input: { noteId: Schema.String, text: Schema.String },
    changes: Note,
    mcp: { does: 'change', description: 'Writes it again.' },
  }),
  TearOut: mutation({
    input: { noteId: Schema.String },
    changes: Note,
    mcp: { does: 'delete', description: 'Tears it out.' },
  }),
});

const note = (noteId: string, text: string) => ({ noteId, text, book: 'one' });

const shown = (...rows: ReadonlyArray<ReturnType<typeof note>>) => ({
  structuredContent: {
    app: 'notes',
    collection: 'Notes',
    cards: rows.map(({ noteId, text }) => ({
      id: noteId,
      title: text,
      line: null,
      picture: null,
    })),
    rows,
  },
});

const card = () => {
  const book = new Map([
    ['milk', note('milk', 'Milk')],
    ['tea', note('tea', 'Tea')],
  ]);
  let isAway = false;
  const asked: Array<readonly [string, Row]> = [];
  const callTool = vi.fn(async (name: string, args: Row) => {
    asked.push([name, args]);
    await Promise.resolve();
    if (isAway) throw new Error('Ada-Mini is away');
    const id = `${args['noteId']}`;
    switch (name) {
      case 'notes_rewrite': {
        const now = note(id, `${args['text']}`.trim());
        book.set(id, now);
        return { structuredContent: now };
      }
      case 'notes_tear_out': {
        const gone = book.get(id);
        book.delete(id);
        return { structuredContent: gone };
      }
      default:
        return shown(...book.values());
    }
  });
  const rows = cardRows(contract, callTool);
  rows.show(shown(...book.values()));
  return {
    rows,
    asked,
    book,
    goAway: () => {
      isAway = true;
    },
    texts: () => rows.seen()?.rows.map((row) => row['text']),
  };
};

it('shows a change at once, then as the App saved it', async () => {
  const { rows, texts } = card();
  const changing = rows.change('Rewrite', {
    noteId: 'milk',
    text: ' Oat milk ',
  });
  expect(texts()).toEqual([' Oat milk ', 'Tea']);
  await changing;
  expect(texts()).toEqual(['Oat milk', 'Tea']);
});

it('takes a deleted row away', async () => {
  const { rows, texts } = card();
  const changing = rows.change('TearOut', { noteId: 'milk' });
  expect(texts()).toEqual(['Tea']);
  await changing;
  expect(texts()).toEqual(['Tea']);
});

it('puts a change back and says why when the App did not do it', async () => {
  const { rows, texts, goAway } = card();
  goAway();
  await rows.change('Rewrite', { noteId: 'milk', text: 'Oat milk' });
  expect(texts()).toEqual(['Milk', 'Tea']);
  expect(rows.seen()?.problem).toBe('Ada-Mini is away');
});

it('asks again for the same rows, on the same Computer', async () => {
  const { rows, asked, book, texts } = card();
  rows.ask({ noteIds: ['milk', 'tea'], onComputer: 'Ada-Mini' });
  book.set('tea', note('tea', 'Green tea'));
  await rows.refresh();
  expect(asked).toEqual([
    ['notes_show_notes', { noteIds: ['milk', 'tea'], onComputer: 'Ada-Mini' }],
  ]);
  expect(texts()).toEqual(['Milk', 'Green tea']);
});

it('never lets an older answer undo a newer change', async () => {
  const { rows, texts } = card();
  const refreshing = rows.refresh();
  const changing = rows.change('Rewrite', { noteId: 'milk', text: 'Oat milk' });
  await Promise.all([refreshing, changing]);
  expect(texts()).toEqual(['Oat milk', 'Tea']);
});
