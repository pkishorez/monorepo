import { Schema } from 'effect';
import { describe, expect, it } from 'vitest';
import { EntityESchema } from '../../../../../eschema/entity-eschema/index.js';
import { ESchema } from '../../../../../eschema/eschema/index.js';
import { TableSnapshot } from '../../../../../snapshot/index.js';
import { StdTable } from '../../../table/index.js';
import { Table } from '../index.js';

const addressSchema = EntityESchema.make('Address', 'addressId', {
  city: Schema.String,
}).build();

const personSchema = EntityESchema.make('Person', 'personId', {
  address: addressSchema.schema,
  createdAt: Schema.String,
  email: Schema.String,
  organizationId: Schema.String,
}).build();

const settingsSchema = ESchema.make('Settings', {
  theme: Schema.String,
}).build();

const makeTable = () =>
  Table.define('people')
    .primary('pk', 'sk')
    .lsi('LSI1', 'LSI1SK')
    .gsi('GSI1', 'GSI1PK', 'GSI1SK')
    .build();

describe('portable Table definition', () => {
  it('defines keyed and single entities against one logical topology', () => {
    const table = makeTable();
    const people = table
      .entity(personSchema)
      .primary({ pk: ['organizationId'] })
      .index('GSI1', 'byEmail', { pk: ['email'] })
      .index('LSI1', 'byCreatedAt', { sk: ['createdAt'] })
      .build();
    const settings = table
      .singleEntity(settingsSchema)
      .default({ theme: 'light' });

    expect(people.table).toBe(table);
    expect(settings.table).toBe(table);
    expect(people.accessPatterns).toEqual({
      byCreatedAt: {
        index: 'LSI1',
        kind: 'lsi',
        pk: ['organizationId'],
        sk: ['createdAt'],
      },
      byEmail: {
        index: 'GSI1',
        kind: 'gsi',
        pk: ['email'],
        sk: ['_u'],
      },
      primary: {
        kind: 'primary',
        pk: ['organizationId'],
        sk: ['personId'],
      },
    });
  });

  it('creates a deterministic adapter-independent snapshot', () => {
    const makeSnapshot = (reverse: boolean, theme: string) => {
      const table = makeTable();
      const keyed = () =>
        table
          .entity(personSchema)
          .primary({ pk: ['organizationId'] })
          .index('GSI1', 'byEmail', { pk: ['email'] })
          .index('LSI1', 'byCreatedAt', { sk: ['createdAt'] })
          .build();
      const single = () =>
        table.singleEntity(settingsSchema).default({ theme });
      if (reverse) {
        const settings = single();
        const people = keyed();
        return TableSnapshot.capture(
          StdTable.make(table, { settings, people }),
        );
      }
      const people = keyed();
      const settings = single();
      return TableSnapshot.capture(StdTable.make(table, { people, settings }));
    };

    const snapshot = makeSnapshot(false, 'light');
    expect(snapshot).toEqual(makeSnapshot(true, 'dark'));
    expect(snapshot).toMatchObject({
      logicalName: 'people',
      topology: {
        primary: { pk: 'pk', sk: 'sk' },
        localSecondaryIndexes: [{ name: 'LSI1', pk: 'pk', sk: 'LSI1SK' }],
        globalSecondaryIndexes: [{ name: 'GSI1', pk: 'GSI1PK', sk: 'GSI1SK' }],
      },
      entities: [
        {
          name: 'Person',
          kind: 'keyed',
          schema: 'Person',
          idField: 'personId',
          primary: { pk: ['organizationId'], sk: ['personId'] },
          accessPatterns: [
            {
              name: 'byCreatedAt',
              index: 'LSI1',
              kind: 'lsi',
              pk: ['organizationId'],
              sk: ['createdAt'],
            },
            {
              name: 'byEmail',
              index: 'GSI1',
              kind: 'gsi',
              pk: ['email'],
              sk: ['_u'],
            },
            {
              name: 'primary',
              kind: 'primary',
              pk: ['organizationId'],
              sk: ['personId'],
            },
          ],
        },
        {
          name: 'Settings',
          kind: 'single',
          schema: 'Settings',
          idField: null,
          primary: { pk: [], sk: [] },
          accessPatterns: [],
        },
        // The table's own snapshot, which every StdTable holds (ADR 0020).
        { name: '__snapshot', kind: 'single' },
        {
          name: '__snapshot_entity',
          kind: 'keyed',
          primary: { pk: [], sk: ['name'] },
        },
        {
          name: '__snapshot_version',
          kind: 'keyed',
          primary: { pk: [], sk: ['id'] },
        },
      ],
    });
    expect(snapshot.schemas.map(({ identity }) => identity)).toEqual([
      'Address',
      'Person',
      'Settings',
      '__snapshot',
      '__snapshot_entity',
      '__snapshot_version',
    ]);
    expect('adapter' in snapshot).toBe(false);
    expect(JSON.stringify(snapshot)).not.toContain('light');
  });

  it('rejects duplicate names without global mutable state', () => {
    const duplicateSlot = Table.define('one')
      .primary('pk', 'sk')
      .lsi('same', 'a');
    expect(() => duplicateSlot.gsi('same', 'b', 'c')).toThrow(
      'Index slot "same" is already defined',
    );

    const table = makeTable();
    table.entity(personSchema).primary().build();
    expect(() => table.entity(personSchema).primary().build()).toThrow(
      'Entity "Person" is already defined',
    );

    const duplicatePattern = makeTable()
      .entity(personSchema)
      .primary()
      .index('GSI1', 'same', { pk: ['email'] });
    expect(() =>
      duplicatePattern.index('LSI1', 'same', { sk: ['createdAt'] }),
    ).toThrow('Access pattern "same" is already defined');

    expect(() =>
      Table.assertUniqueNames([
        makeTable(),
        Table.define('people').primary('a', 'b').build(),
      ]),
    ).toThrow('Logical Table "people" is already defined');
    expect(Table.define('independent').logicalName).toBe('independent');
  });

  it('reserves portable storage attribute names', () => {
    expect(() => Table.define('people').primary('_e', 'sk')).toThrow(
      'Primary partition-key attribute "_e" is reserved for portable storage',
    );
    expect(() =>
      Table.define('people').primary('pk', 'sk').gsi('GSI1', 'data', 'GSI1SK'),
    ).toThrow(
      'Index partition-key attribute "data" is reserved for portable storage',
    );
    expect(() => Table.define('people').primary('key', 'key')).toThrow(
      'Primary partition-key and sort-key attributes must differ',
    );
    expect(() =>
      Table.define('people')
        .primary('pk', 'sk')
        .gsi('GSI1', 'GSI1Key', 'GSI1Key'),
    ).toThrow('Index "GSI1" partition-key and sort-key attributes must differ');
    expect(() =>
      Table.define('people').primary('pk', 'sk').gsi('_entity', 'gpk', 'gsk'),
    ).toThrow('Index slot name "_entity" is reserved');
  });

  it('rejects reused physical key attributes and Entity index slots', () => {
    expect(() =>
      Table.define('people').primary('pk', 'sk').gsi('GSI1', 'pk', 'GSI1SK'),
    ).toThrow('Index "GSI1" key attribute "pk" is already used');
    expect(() =>
      Table.define('people')
        .primary('pk', 'sk')
        .gsi('GSI1', 'GSI1PK', 'GSI1SK')
        .lsi('LSI1', 'GSI1SK'),
    ).toThrow('Index "LSI1" key attribute "GSI1SK" is already used');

    const entity = makeTable()
      .entity(personSchema)
      .primary()
      .index('GSI1', 'byEmail', { pk: ['email'] });
    expect(() =>
      entity.index('GSI1', 'byOrganization', { pk: ['organizationId'] }),
    ).toThrow('Index slot "GSI1" is already used by this Entity');
  });

  it('accepts string and number key paths, nested and through union branches', () => {
    const Doc = EntityESchema.make('Doc', 'docId', {
      boardId: Schema.String,
      rank: Schema.Finite,
      owner: Schema.Union([
        Schema.Struct({ kind: Schema.Literal('user'), userId: Schema.String }),
        Schema.Struct({
          kind: Schema.Literal('team'),
          teamId: Schema.String,
          seat: Schema.Finite,
        }),
      ]),
      assignee: Schema.NullOr(Schema.Struct({ id: Schema.String })),
    }).build();

    const doc = makeTable()
      .entity(Doc)
      .primary({ pk: ['boardId', 'owner.kind'] })
      .index('LSI1', 'byRank', { sk: ['rank'] })
      .index('GSI1', 'byTeam', { pk: ['owner.teamId'], sk: ['owner.seat'] })
      .build();
    expect(doc.accessPatterns.byTeam).toMatchObject({
      pk: ['owner.teamId'],
      sk: ['owner.seat'],
    });
    expect(() =>
      makeTable()
        .entity(Doc)
        .primary()
        .index('GSI1', 'byAssignee', { pk: ['assignee.id'] })
        .build(),
    ).not.toThrow();
  });

  it('refuses a primary key path that is missing or null in some values', () => {
    const Doc = EntityESchema.make('Doc', 'docId', {
      owner: Schema.Union([
        Schema.Struct({ kind: Schema.Literal('user'), userId: Schema.String }),
        Schema.Struct({ kind: Schema.Literal('team'), teamId: Schema.String }),
      ]),
      label: Schema.NullOr(Schema.String),
    }).build();

    expect(() =>
      makeTable()
        .entity(Doc)
        .primary({ pk: ['owner.userId' as never] }),
    ).toThrow(/"owner.userId" is missing or null in some values/);
    expect(() =>
      makeTable()
        .entity(Doc)
        .primary({ pk: ['label' as never] }),
    ).toThrow(/"label" is missing or null in some values/);
  });

  it('treats an optional nested property as missing in some values', () => {
    const Doc = EntityESchema.make('Doc', 'docId', {
      owner: Schema.Struct({ id: Schema.optionalKey(Schema.String) }),
    }).build();

    expect(() =>
      makeTable()
        .entity(Doc)
        .primary({ pk: ['owner.id' as never] }),
    ).toThrow(/"owner.id" is missing or null in some values/);
    expect(() =>
      makeTable()
        .entity(Doc)
        .primary()
        .index('GSI1', 'byOwner', { pk: ['owner.id'] })
        .build(),
    ).not.toThrow();
  });

  it('refuses key paths that do not end at a string or number', () => {
    const Doc = EntityESchema.make('Doc', 'docId', {
      dueAt: Schema.DateFromString,
      tags: Schema.Array(Schema.Struct({ name: Schema.String })),
      scores: Schema.Record(Schema.String, Schema.String),
      done: Schema.Boolean,
      mixed: Schema.Union([Schema.String, Schema.Finite]),
    }).build();
    const index = (component: string) => () =>
      makeTable()
        .entity(Doc)
        .primary()
        .index('GSI1', 'byIt', { pk: [component as never] });

    expect(index('dueAt')).toThrow(/"dueAt" ends at a Declaration/);
    expect(index('tags.name')).toThrow(/"tags.name" passes through an array/);
    expect(index('scores.a')).toThrow(/"scores.a" passes through a record/);
    expect(index('done')).toThrow(/"done" ends at a Boolean/);
    expect(index('mixed')).toThrow(/"mixed" mixes strings and numbers/);
    expect(index('nothing')).toThrow(/"nothing" does not exist/);
  });

  it('accepts identifier-annotated string components behind $defs refs', () => {
    const annotated = EntityESchema.make('Annotated', 'id', {
      threadId: ESchema.id('ThreadId'),
    }).build();

    expect(() =>
      makeTable()
        .entity(annotated)
        .primary({ pk: ['threadId'] })
        .build(),
    ).not.toThrow();
  });

  it('deduplicates shared schemas and rejects conflicting identities', () => {
    const shared = EntityESchema.make('Shared', 'id', {
      value: Schema.String,
    }).build();
    const left = EntityESchema.make('Left', 'id', {
      shared: shared.schema,
    }).build();
    const right = EntityESchema.make('Right', 'id', {
      shared: shared.schema,
    }).build();
    const table = makeTable();
    const lefts = table.entity(left).primary().build();
    const rights = table.entity(right).primary().build();
    expect(
      TableSnapshot.capture(
        StdTable.make(table, { lefts, rights }),
      ).schemas.filter(({ identity }) => identity === 'Shared'),
    ).toHaveLength(1);

    const one = EntityESchema.make('Conflict', 'id', {
      value: Schema.String,
    }).build();
    const two = EntityESchema.make('Conflict', 'id', {
      value: Schema.Finite,
    }).build();
    const conflictTable = makeTable();
    const conflicting = StdTable.make(conflictTable, {
      ones: conflictTable
        .entity(EntityESchema.make('One', 'id', { nested: one.schema }).build())
        .primary()
        .build(),
      twos: conflictTable
        .entity(EntityESchema.make('Two', 'id', { nested: two.schema }).build())
        .primary()
        .build(),
    });
    expect(() => TableSnapshot.capture(conflicting)).toThrow(
      'is claimed by different ESchemas',
    );
  });
});
