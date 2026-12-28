import type { BetterAuthPlugin } from 'better-auth';

const MODEL = 'note';

export const NOTE_LENGTH = 80;

export const notesPlugin = () =>
  ({
    id: 'kestack-notes',
    schema: {
      [MODEL]: {
        fields: {
          userId: {
            type: 'string',
            required: true,
            references: { model: 'user', field: 'id', onDelete: 'cascade' },
            index: true,
          },
          sessionId: {
            type: 'string',
            required: false,
            unique: true,
            references: { model: 'session', field: 'id', onDelete: 'cascade' },
          },
          codeHash: { type: 'string', required: false, unique: true },
          text: { type: 'string', required: true },
        },
      },
    },
  }) satisfies BetterAuthPlugin;

type Where = Array<{
  field: string;
  value: string | string[];
  operator?: 'eq' | 'in';
}>;

interface NotesTable {
  readonly findOne: <T>(input: {
    model: string;
    where: Where;
  }) => Promise<T | null>;
  readonly findMany: <T>(input: {
    model: string;
    where: Where;
  }) => Promise<T[]>;
  readonly create: (input: {
    model: string;
    data: Record<string, unknown>;
  }) => Promise<unknown>;
  readonly update: (input: {
    model: string;
    where: Where;
    update: Record<string, unknown>;
  }) => Promise<unknown>;
  readonly deleteMany: (input: {
    model: string;
    where: Where;
  }) => Promise<unknown>;
}

interface Note {
  readonly id: string;
  readonly userId: string;
  readonly sessionId?: string | null;
  readonly codeHash?: string | null;
  readonly text: string;
}

export type NoteOn =
  | { readonly sessionId: string }
  | { readonly codeHash: string };

const whereOf = (on: NoteOn): Where =>
  'sessionId' in on
    ? [{ field: 'sessionId', value: on.sessionId }]
    : [{ field: 'codeHash', value: on.codeHash }];

export const notesIn = (table: NotesTable) => ({
  readAll: async (userId: string): Promise<ReadonlyMap<string, string>> => {
    const notes = await table.findMany<Note>({
      model: MODEL,
      where: [{ field: 'userId', value: userId }],
    });
    return new Map(
      notes.flatMap(({ sessionId, codeHash, text }) => {
        const on = sessionId ?? codeHash;
        return on ? [[on, text] as const] : [];
      }),
    );
  },
  write: async (userId: string, on: NoteOn, text: string) => {
    const where = whereOf(on);
    if (!text) return void (await table.deleteMany({ model: MODEL, where }));
    const kept = await table.findOne<Note>({ model: MODEL, where });
    await (kept
      ? table.update({ model: MODEL, where, update: { userId, text } })
      : table.create({ model: MODEL, data: { userId, ...on, text } }));
  },
  giveToSignIn: async (
    codeHash: string,
    { id, userId }: { readonly id: string; readonly userId: string },
  ) => {
    const where = whereOf({ codeHash });
    const kept = await table.findOne<Note>({ model: MODEL, where });
    if (kept === null) return;
    await (kept.userId === userId
      ? table.update({
          model: MODEL,
          where,
          update: { sessionId: id, codeHash: null },
        })
      : table.deleteMany({ model: MODEL, where }));
  },
  forget: async (codeHashes: ReadonlyArray<string>) => {
    if (codeHashes.length > 0)
      await table.deleteMany({
        model: MODEL,
        where: [{ field: 'codeHash', value: [...codeHashes], operator: 'in' }],
      });
  },
});
