import { Effect, Struct } from 'effect';
import { Authz } from '@kestack/auth-toolkit';
import type { Note } from '../../contract/index.ts';
import { notesTable } from './table.ts';

export { notesTable };

const { notes } = notesTable.entities;

const MOST = 1000;

export const read = Effect.gen(function* () {
  const { user } = yield* Authz.User;
  const { items } = yield* notes.query(
    'primary',
    { pk: { owner: user.id }, '>=': null },
    { limit: MOST },
  );
  return {
    notes: items
      .map(({ value }): Note => Struct.omit(value, ['owner']))
      .toSorted((one, other) => one.writtenAt.localeCompare(other.writtenAt)),
  };
}).pipe(Effect.orDie);

export const write = ({ text }: { readonly text: string }) =>
  Effect.gen(function* () {
    const { user } = yield* Authz.User;
    const note: Note = {
      id: crypto.randomUUID(),
      text,
      writtenAt: new Date().toISOString(),
    };
    yield* notes.insert({ ...note, owner: user.id });
    return note;
  }).pipe(Effect.orDie);
