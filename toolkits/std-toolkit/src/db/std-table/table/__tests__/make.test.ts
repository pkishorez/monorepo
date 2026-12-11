import { Effect, Schema } from 'effect';
import { describe, expect, it } from 'vitest';
import { EntityESchema } from '../../../../eschema/entity-eschema/index.js';
import { ESchema } from '../../../../eschema/eschema/index.js';
import { Memory } from '../../../memory/index.js';
import { StdTable } from '../table.js';

const Todo = EntityESchema.make('Todo', 'todoId', {
  listId: Schema.String,
  title: Schema.String,
}).build();
const Note = EntityESchema.make('Note', 'noteId', {
  text: Schema.String,
}).build();
const Settings = ESchema.make('Settings', { theme: Schema.String }).build();

const define = (name: string) =>
  StdTable.define(name).primary('pk', 'sk').build();

describe('StdTable.make', () => {
  it('gives each entity its surface, keyed as the record keys it', async () => {
    const table = define('app');
    const todos = table
      .entity(Todo)
      .primary({ pk: ['listId'] })
      .build();
    const settings = table.singleEntity(Settings).default({ theme: 'light' });
    const App = StdTable.make(table, { todos, settings });

    const read = await Effect.runPromise(
      Effect.gen(function* () {
        yield* App.entities.todos.insert({
          listId: 'l1',
          todoId: 't1',
          title: 'Milk',
        });
        yield* App.entities.settings.set({ theme: 'dark' });
        return {
          todo: yield* App.entities.todos.get({ listId: 'l1', todoId: 't1' }),
          settings: yield* App.entities.settings.get(),
        };
      }).pipe(Effect.provide(Memory.bind(App).layer)),
    );

    expect(read.todo?.value.title).toBe('Milk');
    expect(read.settings.value.theme).toBe('dark');
  });

  it('holds its own snapshot entities first, then the app entities', () => {
    const table = define('ordered');
    const notes = table.entity(Note).primary().build();
    const todos = table
      .entity(Todo)
      .primary({ pk: ['listId'] })
      .build();
    const App = StdTable.make(table, { todos, notes });

    expect(App.meta.entities.map(({ name }) => name)).toEqual([
      '__snapshot',
      '__snapshot_entity',
      '__snapshot_version',
      'Todo',
      'Note',
    ]);
    expect(App.meta.snapshot.entities.map(({ name }) => name)).toContain(
      'Todo',
    );
    expect(StdTable.snapshot(App).entities.map(({ name }) => name)).toContain(
      'Todo',
    );
  });

  it('throws when an entity defined on the table is left out', () => {
    const table = define('left-out');
    const todos = table
      .entity(Todo)
      .primary({ pk: ['listId'] })
      .build();
    table.entity(Note).primary().build();

    expect(() => StdTable.make(table, { todos })).toThrow(
      'StdTable "left-out": "Note" is defined on the table but not passed to StdTable.make',
    );
  });

  it('throws for an entity of another table, even one with the same name', () => {
    const table = define('same');
    const twin = define('same');
    const todos = twin
      .entity(Todo)
      .primary({ pk: ['listId'] })
      .build();

    expect(() => StdTable.make(table, { todos })).toThrow(
      'entity "Todo" (key "todos") was defined on another definition of this table',
    );
  });

  it('throws for one entity under two keys', () => {
    const table = define('twice');
    const todos = table
      .entity(Todo)
      .primary({ pk: ['listId'] })
      .build();

    expect(() => StdTable.make(table, { todos, again: todos })).toThrow(
      'entity "Todo" is under both "todos" and "again"',
    );
  });

  it('allows table-method names like scan, snapshot, transact, and entities as entity keys', async () => {
    const table = define('free-names');
    const scan = table
      .entity(
        EntityESchema.make('Scan', 'id', { label: Schema.String }).build(),
      )
      .primary()
      .build();
    const snapshot = table
      .entity(
        EntityESchema.make('Snap', 'id', { label: Schema.String }).build(),
      )
      .primary()
      .build();
    const transact = table
      .entity(EntityESchema.make('Tx', 'id', { label: Schema.String }).build())
      .primary()
      .build();
    const entities = table
      .entity(EntityESchema.make('Ent', 'id', { label: Schema.String }).build())
      .primary()
      .build();
    const App = StdTable.make(table, { scan, snapshot, transact, entities });

    const values = await Effect.runPromise(
      Effect.gen(function* () {
        yield* App.entities.scan.insert({ id: '1', label: 'scan' });
        yield* App.entities.snapshot.insert({ id: '2', label: 'snapshot' });
        yield* App.entities.transact.insert({ id: '3', label: 'transact' });
        yield* App.entities.entities.insert({ id: '4', label: 'entities' });
        return [
          (yield* App.entities.scan.get({ id: '1' }))?.value.label,
          (yield* App.entities.snapshot.get({ id: '2' }))?.value.label,
          (yield* App.entities.transact.get({ id: '3' }))?.value.label,
          (yield* App.entities.entities.get({ id: '4' }))?.value.label,
        ];
      }).pipe(Effect.provide(Memory.bind(App).layer)),
    );

    expect(values).toEqual(['scan', 'snapshot', 'transact', 'entities']);
  });

  it('throws when two entities of one table share a name', () => {
    const table = define('names');
    table.entity(Todo).primary().build();

    expect(() => table.entity(Todo).primary().build()).toThrow(
      'Entity "Todo" is already defined on table "names"',
    );
  });

  it('makes setup throw for an entity defined after make', async () => {
    const table = define('late');
    const todos = table
      .entity(Todo)
      .primary({ pk: ['listId'] })
      .build();
    const App = StdTable.make(table, { todos });
    table.entity(Note).primary().build();

    await expect(Effect.runPromise(Memory.bind(App).setup)).rejects.toThrow(
      'StdTable "late": "Note" is defined on the table but not passed to StdTable.make',
    );
  });

  it('checks a copy of a StdTable at setup as well', async () => {
    const table = define('copied');
    const todos = table
      .entity(Todo)
      .primary({ pk: ['listId'] })
      .build();
    const App = StdTable.make(table, { todos });
    table.entity(Note).primary().build();

    await expect(
      Effect.runPromise(Memory.bind({ ...App }).setup),
    ).rejects.toThrow('"Note" is defined on the table');
  });
});
