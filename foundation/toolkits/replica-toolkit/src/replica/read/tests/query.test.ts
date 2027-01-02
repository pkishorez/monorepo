import { and, eq, gt, ilike, inArray } from '@tanstack/db';
import { Actor, Runtime } from '@kestack/kabuki';
import { Effect, Layer, Schema } from 'effect';
import { describe, expect, it } from 'vitest';
import { Replica } from '../../../index.js';
import { Sync } from '../../tables/index.js';
import { mount, sourceInfo } from '../../tables/tests/fixtures.js';
import { ReplicaMemory } from '../../../storage/memory.js';
import { Task, eventually, follow, makeServer, run, task } from './fixtures.js';

const { query } = Replica;

const setup = () => {
  const made = makeServer();
  const { Tasks, Computers, Todos, CurrentProfile, BillingSummary } = made;

  const ProjectTasks = query('ProjectTasks', {
    requires: { tasks: Tasks },
    args: Schema.Struct({ account: Schema.String, projectId: Schema.String }),
    query:
      ({ account, projectId }, { tasks }) =>
      (q) =>
        q
          .from({ task: tasks.at({ account }) })
          .where(({ task }) => eq(task.projectId, projectId))
          .orderBy(({ task }) => task.updatedAt, 'desc'),
  });

  const AccountTodos = query('AccountTodos', {
    requires: { computers: Computers, todos: Todos },
    args: Schema.Struct({ account: Schema.String }),
    query:
      ({ account }, { computers, todos }) =>
      (q) =>
        q
          .from({ todo: todos.group({ account }) })
          .join({ computer: computers.at({ account }) }, ({ todo, computer }) =>
            eq(todo.$computer, computer.id),
          )
          .where(({ todo }) => eq(todo.done, false)),
  });

  const SomeTodos = query('SomeTodos', {
    requires: { todos: Todos },
    args: Schema.Struct({
      account: Schema.String,
      computers: Schema.Array(Schema.String),
    }),
    query:
      ({ account, computers }, { todos }) =>
      (q) =>
        q.from({ todo: todos.group({ account, computer: computers }) }),
  });

  const EveryTodo = query('EveryTodo', {
    requires: { todos: Todos },
    query:
      (_, { todos }) =>
      (q) =>
        q.from({ todo: todos.group() }),
  });

  const Dashboard = query('Dashboard', {
    requires: { profile: CurrentProfile, billing: BillingSummary },
    args: Schema.Struct({ account: Schema.String, month: Schema.String }),
    query:
      ({ account, month }, { profile, billing }) =>
      (q) =>
        q
          .from({ p: profile.at({ account }) })
          .leftJoin({ b: billing.at({ account, month }) }, ({ p, b }) =>
            eq(p.$account, b.$account),
          )
          .select(({ p, b }) => ({ name: p.name, plan: b?.plan }))
          .findOne(),
  });

  const TaskBoard = query('TaskBoard', {
    requires: {
      tasks: Tasks,
      profile: CurrentProfile,
      billing: BillingSummary,
    },
    args: Schema.Struct({
      account: Schema.String,
      projectId: Schema.String,
      month: Schema.String,
    }),
    query:
      ({ account, projectId, month }, { tasks, profile, billing }) =>
      (q) =>
        q
          .from({ task: tasks.at({ account }) })
          .join({ p: profile.at({ account }) }, ({ task, p }) =>
            eq(task.$account, p.$account),
          )
          .leftJoin({ b: billing.at({ account, month }) }, ({ task, b }) =>
            eq(task.$account, b.$account),
          )
          .where(({ task }) => eq(task.projectId, projectId))
          .orderBy(({ task }) => task.updatedAt, 'asc')
          .select(({ task, p, b }) => ({
            id: task.id,
            owner: p.name,
            plan: b?.plan,
          })),
  });

  const SearchCachedTasks = query('SearchCachedTasks', {
    requires: { tasks: Tasks },
    args: Schema.Struct({ account: Schema.String, term: Schema.String }),
    query:
      ({ account, term }, { tasks }) =>
      (q) =>
        q
          .from({ task: tasks.at({ account }).cachedOnly() })
          .where(({ task }) => ilike(task.title, `%${term}%`)),
  });

  const MonthsOf = (cached: boolean) =>
    query(`Months${cached ? 'Cached' : ''}`, {
      requires: { tasks: Tasks, billing: BillingSummary },
      args: Schema.Struct({ account: Schema.String }),
      query:
        ({ account }, { tasks, billing }) =>
        (q) => {
          const months = billing.group({ account });
          return q
            .from({ task: tasks.at({ account }) })
            .join({ b: cached ? months.cachedOnly() : months }, ({ task, b }) =>
              eq(task.$account, b.$account),
            )
            .where(({ task }) => eq(task.projectId, 'p1'));
        },
    });

  return {
    ...made,
    ProjectTasks,
    AccountTodos,
    SomeTodos,
    EveryTodo,
    Dashboard,
    TaskBoard,
    SearchCachedTasks,
    MonthsOf,
  };
};

type Setup = ReturnType<typeof setup>;

const within = <A, E>(body: (given: Setup) => Effect.Effect<A, E, any>) =>
  run(
    Effect.gen(function* () {
      const given = setup();
      const context = yield* Layer.build(given.layer);
      return yield* body(given).pipe(Effect.provideContext(context));
    }),
  );

const success = (value: unknown) =>
  expect.objectContaining({ _tag: 'Success', value });

describe('Replica.query', () => {
  it('A: reads one partition through its where, ordered, with $sync and group fields', () =>
    within(({ ProjectTasks, server }) =>
      Effect.gen(function* () {
        expect(server.asked).toEqual([]);
        const result = yield* ProjectTasks.effect.snapshot({
          account: 'acct',
          projectId: 'p1',
        });
        expect(result).toMatchObject({
          _tag: 'Success',
          fetching: false,
          stale: false,
        });
        const rows = (result as { value: Array<Record<string, unknown>> })
          .value;
        expect(rows.map((row) => row.id)).toEqual(['b', 'a']);
        expect(rows[0]).toMatchObject({
          id: 'b',
          projectId: 'p1',
          $sync: { status: 'synced' },
          $account: 'acct',
        });
        expect(Object.keys(rows[0]!)).not.toContain('$collectionId');
        expect(server.asked).toEqual(['tasks:p1']);
      }),
    ));

  it('A: fails loudly when no partition serves the where', () =>
    within(({ Tasks }) =>
      Effect.gen(function* () {
        const Everything = query('Everything', {
          requires: { tasks: Tasks },
          query:
            (_, { tasks }) =>
            (q) =>
              q.from({ task: tasks.at({ account: 'acct' }) }),
        });
        const result = yield* Everything.effect.snapshot({});
        expect(result).toMatchObject({
          _tag: 'Failure',
          error: {
            _tag: 'ReplicaSyncError',
            message: expect.stringContaining('no partition serves'),
          },
          value: null,
        });
      }),
    ));

  it('B: joins a group of every computer to its computer row', () =>
    within(({ AccountTodos, Todos, server }) =>
      Effect.gen(function* () {
        const todos = yield* Todos;
        for (const computer of ['mac', 'pc'])
          yield* Effect.scoped(
            Effect.flatMap(
              mount(todos.at({ account: 'acct', computer })),
              (mounted) =>
                eventually(() => expect(mounted.current().synced).toBe(true)),
            ),
          );
        server.asked.length = 0;
        const result = yield* AccountTodos.effect.snapshot({
          account: 'acct',
        });
        const rows = (
          result as {
            value: Array<{
              todo: Record<string, unknown>;
              computer: Record<string, unknown>;
            }>;
          }
        ).value;
        expect(
          rows.map(({ todo, computer }) => [todo.id, computer.name]).sort(),
        ).toEqual([
          ['t1', 'Mac'],
          ['t3', 'PC'],
        ]);
        expect(rows[0]!.todo).toMatchObject({
          $sync: { status: 'synced' },
          $account: 'acct',
        });
        expect([...server.asked].sort()).toEqual([
          'computers:acct',
          'todos:mac',
          'todos:pc',
        ]);
      }),
    ));

  it('C and D: a group of listed computers, and a group of everything', () =>
    within(({ SomeTodos, EveryTodo, Todos }) =>
      Effect.gen(function* () {
        for (const [account, computer] of [
          ['acct', 'mac'],
          ['acct', 'pc'],
          ['other', 'mini'],
        ] as const)
          yield* Todos.effect.upsert({ account, computer }, [
            { id: `${computer}-local`, title: computer, done: false },
          ]);
        const some = yield* SomeTodos.effect.snapshot({
          account: 'acct',
          computers: ['pc'],
        });
        expect(
          (some as { value: Array<{ id: string }> }).value
            .map(({ id }) => id)
            .sort(),
        ).toEqual(['t3']);
        const every = yield* EveryTodo.effect.snapshot({});
        expect(
          (every as { value: Array<{ id: string }> }).value
            .map(({ id }) => id)
            .sort(),
        ).toEqual(['t1', 't2', 't3', 't4']);
      }),
    ));

  it('E: joins two Singles into one value with findOne', () =>
    within(({ Dashboard, server }) =>
      Effect.gen(function* () {
        const result = yield* Dashboard.effect.snapshot({
          account: 'acct',
          month: 'jan',
        });
        expect(result).toMatchObject(
          success({ name: 'Name of acct', plan: 'pro' }),
        );
        expect([...server.asked].sort()).toEqual([
          'billing:jan',
          'profile:acct',
        ]);
      }),
    ));

  it('E: joins two Singles and a Collection, fetching each Single once', () =>
    within(({ TaskBoard, server }) =>
      Effect.gen(function* () {
        const result = yield* TaskBoard.effect.snapshot({
          account: 'acct',
          projectId: 'p1',
          month: 'feb',
        });
        expect(result).toMatchObject(
          success([
            { id: 'a', owner: 'Name of acct', plan: 'free' },
            { id: 'b', owner: 'Name of acct', plan: 'free' },
          ]),
        );
        expect([...server.asked].sort()).toEqual([
          'billing:feb',
          'profile:acct',
          'tasks:p1',
        ]);
      }),
    ));

  it('F: a cachedOnly source never fetches', () =>
    within(({ SearchCachedTasks, Tasks, server }) =>
      Effect.gen(function* () {
        yield* Tasks.effect.upsert({ account: 'acct' }, [
          task('x', 'p9', 1),
          { ...task('y', 'p8', 2), title: 'needle' },
        ]);
        const { last } = yield* follow(
          SearchCachedTasks.effect.stream({ account: 'acct', term: 'need' }),
        );
        yield* eventually(() =>
          expect(last()).toMatchObject(
            success([expect.objectContaining({ id: 'y' })]),
          ),
        );
        yield* SearchCachedTasks.effect.refresh({
          account: 'acct',
          term: 'need',
        });
        yield* Effect.sleep('5 millis');
        expect(server.asked).toEqual([]);
      }),
    ));

  it('G: a parameterised Single across rows must be pinned or cachedOnly', () =>
    within(({ MonthsOf, BillingSummary, server }) =>
      Effect.gen(function* () {
        const refused = yield* MonthsOf(false).effect.snapshot({
          account: 'acct',
        });
        expect(refused).toMatchObject({
          _tag: 'Failure',
          error: { message: expect.stringContaining('.cachedOnly()') },
        });
        yield* BillingSummary.effect.snapshot({
          account: 'acct',
          month: 'jan',
        });
        yield* BillingSummary.effect.snapshot({
          account: 'acct',
          month: 'feb',
        });
        server.asked.length = 0;
        const result = yield* MonthsOf(true).effect.snapshot({
          account: 'acct',
        });
        const rows = (
          result as {
            value: Array<{ task: { id: string }; b: { plan: string } }>;
          }
        ).value;
        expect(rows.map(({ task, b }) => [task.id, b.plan]).sort()).toEqual([
          ['a', 'free'],
          ['a', 'pro'],
          ['b', 'free'],
          ['b', 'pro'],
        ]);
        expect(server.asked).toEqual(['tasks:p1']);
      }),
    ));

  it('plans through a real where: only the matched partitions fetch', () =>
    within(({ ProjectTasks, Tasks, server }) =>
      Effect.gen(function* () {
        yield* ProjectTasks.effect.snapshot({
          account: 'acct',
          projectId: 'p2',
        });
        expect(server.asked).toEqual(['tasks:p2']);
        const Picked = query('Picked', {
          requires: { tasks: Tasks },
          args: Schema.Struct({ projects: Schema.Array(Schema.String) }),
          query:
            ({ projects }, { tasks }) =>
            (q) =>
              q
                .from({ task: tasks.at({ account: 'acct' }) })
                .where(({ task }) =>
                  and(
                    inArray(task.projectId, [...projects]),
                    gt(task.updatedAt, 0),
                  ),
                ),
        });
        server.asked.length = 0;
        const result = yield* Picked.effect.snapshot({
          projects: ['p1', 'p3'],
        });
        expect(
          (result as { value: Array<{ id: string }> }).value
            .map(({ id }) => id)
            .sort(),
        ).toEqual(['a', 'b']);
        expect([...server.asked].sort()).toEqual(['tasks:p1', 'tasks:p3']);
      }),
    ));

  it('gives a row that did not change as the same object, when another did', () =>
    within(({ ProjectTasks, server }) =>
      Effect.gen(function* () {
        const args = { account: 'acct', projectId: 'p1' };
        const { last } = yield* follow(ProjectTasks.effect.stream(args));
        const rows = () =>
          (last() as { value: ReadonlyArray<Task> | null }).value ?? [];
        yield* eventually(() => {
          expect(last()).toMatchObject({ _tag: 'Success', fetching: false });
          expect(rows()).toHaveLength(2);
        });
        const [b, a] = rows();
        server.tasks = server.tasks.map((row) =>
          row.id === 'b' ? { ...row, title: 'New', updatedAt: 4 } : row,
        );
        yield* ProjectTasks.effect.refresh(args);
        yield* eventually(() => expect(rows()[0]?.title).toBe('New'));
        expect(rows()[0]).not.toBe(b);
        expect(rows()[1]).toBe(a);
      }),
    ));

  it('lets go of rows that are deleted, the last one too', () =>
    within(({ ProjectTasks, server }) =>
      Effect.gen(function* () {
        const args = { account: 'acct', projectId: 'p1' };
        const { last } = yield* follow(ProjectTasks.effect.stream(args));
        const ids = () =>
          (last() as { value: ReadonlyArray<Task> | null }).value?.map(
            ({ id }) => id,
          );
        yield* eventually(() => expect(ids()).toEqual(['b', 'a']));
        for (const left of [['a'], []]) {
          server.tasks = server.tasks.filter(({ id }) => left.includes(id));
          yield* ProjectTasks.effect.refresh(args);
          yield* eventually(() => expect(ids()).toEqual(left));
        }
      }),
    ));

  it('gives the same list while it only fetches', () =>
    within(({ ProjectTasks, server }) =>
      Effect.gen(function* () {
        const args = { account: 'acct', projectId: 'p1' };
        const { seen, last } = yield* follow(ProjectTasks.effect.stream(args));
        yield* eventually(() =>
          expect(last()).toMatchObject({ _tag: 'Success', fetching: false }),
        );
        const { value } = last() as { value: ReadonlyArray<Task> };
        const before = seen.length;
        let release = () => {};
        server.gate = new Promise<void>((resolve) => (release = resolve));
        yield* Effect.forkChild(ProjectTasks.effect.refresh(args));
        yield* eventually(() =>
          expect(last()).toMatchObject({ fetching: true }),
        );
        release();
        yield* eventually(() =>
          expect(last()).toMatchObject({ fetching: false }),
        );
        for (const one of seen.slice(before))
          expect((one as { value: unknown }).value).toBe(value);
      }),
    ));

  it('refresh fetches again while read', () =>
    within(({ ProjectTasks, server }) =>
      Effect.gen(function* () {
        const args = { account: 'acct', projectId: 'p1' };
        const { last } = yield* follow(ProjectTasks.effect.stream(args));
        yield* eventually(() =>
          expect(last()).toMatchObject({ _tag: 'Success', fetching: false }),
        );
        server.tasks.push(task('d', 'p1', 9));
        yield* ProjectTasks.effect.refresh(args);
        yield* eventually(() =>
          expect(
            (last() as { value: Array<{ id: string }> }).value.map(
              ({ id }) => id,
            ),
          ).toEqual(['d', 'b', 'a']),
        );
        expect(server.asked).toEqual(['tasks:p1', 'tasks:p1']);
      }),
    ));

  it('loadOlder pages a newToOld source back', () =>
    run(
      Effect.gen(function* () {
        const rows = [1, 2, 3, 4, 5].map((at) => task(`t${at}`, 'p', at));
        const Activity = Replica.collection('activity', {
          schema: Task,
          id: 'id',
          version: (row) => row.updatedAt,
          sync: () =>
            Sync.newToOld<Task>({
              fetchOlder: ({ before }) =>
                Effect.sync(() =>
                  rows
                    .filter(
                      (row) =>
                        before === null || row.updatedAt < before.updatedAt,
                    )
                    .sort((a, b) => b.updatedAt - a.updatedAt)
                    .slice(0, 2),
                ),
              fetchNewer: ({ after }) =>
                Effect.sync(() =>
                  rows
                    .filter(
                      (row) =>
                        after === null || row.updatedAt > after.updatedAt,
                    )
                    .sort((a, b) => a.updatedAt - b.updatedAt)
                    .slice(0, 2),
                ),
            }),
        });
        const Recent = query('Recent', {
          requires: { activity: Activity },
          query:
            (_, { activity }) =>
            (q) =>
              q
                .from({ row: activity.at() })
                .orderBy(({ row }) => row.updatedAt, 'desc'),
        });
        const context = yield* Layer.build(
          Activity.layer.pipe(Layer.provideMerge(ReplicaMemory.layer())),
        );
        yield* Effect.gen(function* () {
          const { last } = yield* follow(Recent.effect.stream({}));
          const ids = () =>
            (last() as { value: Array<{ id: string }> }).value.map(
              ({ id }) => id,
            );
          yield* eventually(() =>
            expect(last()).toMatchObject({ _tag: 'Success', hasOlder: true }),
          );
          expect(ids()).toEqual(['t5', 't4']);
          yield* Recent.effect.loadOlder({});
          yield* eventually(() =>
            expect(ids()).toEqual(['t5', 't4', 't3', 't2']),
          );
        }).pipe(Effect.provideContext(context));
      }),
    ));

  it('combines status: fetching and stale while any source is, at the oldest', () =>
    within(({ Dashboard, CurrentProfile, server }) =>
      Effect.gen(function* () {
        yield* CurrentProfile.effect.snapshot({ account: 'acct' });
        const profile = yield* CurrentProfile;
        const profiled = yield* mount(profile.at({ account: 'acct' }));
        const profiledAt = profiled.current().at;
        yield* Effect.sleep('5 millis');
        let release: () => void = () => {};
        server.gate = new Promise<void>((resolve) => (release = resolve));
        const { last } = yield* follow(
          Dashboard.effect.stream({ account: 'acct', month: 'jan' }),
        );
        yield* eventually(() =>
          expect(last()).toMatchObject({
            _tag: 'Success',
            value: { name: 'Name of acct' },
            fetching: true,
            stale: true,
          }),
        );
        release();
        server.gate = null;
        yield* eventually(() =>
          expect(last()).toMatchObject({
            _tag: 'Success',
            value: { name: 'Name of acct', plan: 'pro' },
            fetching: false,
            stale: false,
          }),
        );
        expect(last()).toMatchObject({ at: profiledAt });
      }),
    ));

  it('a failing source keeps the last value', () =>
    within(({ ProjectTasks, server }) =>
      Effect.gen(function* () {
        const args = { account: 'acct', projectId: 'p1' };
        const { last } = yield* follow(ProjectTasks.effect.stream(args));
        yield* eventually(() =>
          expect(last()).toMatchObject({ _tag: 'Success', fetching: false }),
        );
        server.failing = true;
        yield* ProjectTasks.effect.refresh(args);
        yield* eventually(() =>
          expect(last()).toMatchObject({
            _tag: 'Failure',
            error: { _tag: 'ReplicaSyncError', message: 'tasks:p1 is down' },
            value: [
              expect.objectContaining({ id: 'b' }),
              expect.objectContaining({ id: 'a' }),
            ],
          }),
        );
      }),
    ));

  it('unmounts every source when the last reader leaves', () =>
    within(({ Dashboard, CurrentProfile }) =>
      Effect.gen(function* () {
        const profile = yield* CurrentProfile;
        yield* Effect.scoped(
          Effect.gen(function* () {
            const { last } = yield* follow(
              Dashboard.effect.stream({ account: 'acct', month: 'jan' }),
            );
            yield* eventually(() =>
              expect(last()).toMatchObject({
                _tag: 'Success',
                fetching: false,
              }),
            );
            const table = sourceInfo(
              profile.at({ account: 'acct' }),
            ).service.tableOf({ account: 'acct' });
            expect(table.inspect().parts[0]!.readers).toBeGreaterThan(0);
          }),
        );
        const table = sourceInfo(
          profile.at({ account: 'acct' }),
        ).service.tableOf({ account: 'acct' });
        yield* eventually(() =>
          expect(
            table.inspect().parts.every((part) => part.readers === 0),
          ).toBe(true),
        );
      }),
    ));

  it('prefetch warms every source once, keeps staleTime, then lets go', () =>
    within(({ Dashboard, CurrentProfile, server }) =>
      Effect.gen(function* () {
        const args = { account: 'acct', month: 'jan' };
        yield* Dashboard.effect.prefetch(args);
        expect([...server.asked].sort()).toEqual([
          'billing:jan',
          'profile:acct',
        ]);
        const profile = yield* CurrentProfile;
        const table = sourceInfo(
          profile.at({ account: 'acct' }),
        ).service.tableOf({ account: 'acct' });
        yield* eventually(() =>
          expect(
            table.inspect().parts.every((part) => part.readers === 0),
          ).toBe(true),
        );
        yield* Dashboard.effect.prefetch(args);
        expect(
          server.asked.filter((asked) => asked === 'profile:acct'),
        ).toHaveLength(1);
        expect(yield* Dashboard.effect.snapshot(args)).toMatchObject({
          _tag: 'Success',
          value: { name: 'Name of acct', plan: 'pro' },
        });
      }),
    ));

  it('lists its collections for Replica.requires', () => {
    const { ProjectTasks, TaskBoard, Tasks, CurrentProfile, BillingSummary } =
      setup();
    const services = Replica.requires(ProjectTasks, TaskBoard);
    expect(services).toContain(Tasks);
    expect(services).toContain(CurrentProfile);
    expect(services).toContain(BillingSummary);
    expect(new Set(services).size).toBe(services.length);
  });

  it('is read by a Kabuki Actor through .data and .read, and refreshed by a Command', () =>
    run(
      Effect.gen(function* () {
        const { ProjectTasks, layer, server } = setup();
        const Board = Actor.define('Board', {
          requires: Replica.requires(ProjectTasks),
          model: { account: Schema.String, projectId: Schema.String },
          message: { Refresh: {} },
          data: { tasks: ProjectTasks.data },
        });
        const BoardLive = Board.build({
          init: () => ({ model: { account: 'acct', projectId: 'p1' } }),
          on: {
            Refresh: (_, { model }) => ({
              command: ProjectTasks.refresh({
                account: model.account,
                projectId: model.projectId,
              }),
            }),
          },
          data: {
            tasks: ProjectTasks.read(({ model }) => ({
              account: model.account,
              projectId: model.projectId,
            })),
          },
        });
        const app = yield* Runtime.scoped(BoardLive, { layer });
        yield* eventually(() =>
          expect(app.root.data.tasks).toMatchObject({
            status: 'ready',
            value: {
              _tag: 'Success',
              fetching: false,
              value: [
                expect.objectContaining({ id: 'b' }),
                expect.objectContaining({ id: 'a' }),
              ],
            },
          }),
        );
        server.tasks.push(task('z', 'p1', 10));
        app.root.send({ _tag: 'Refresh' });
        yield* eventually(() =>
          expect(app.root.data.tasks).toMatchObject({
            value: {
              _tag: 'Success',
              value: [
                expect.objectContaining({ id: 'z' }),
                expect.objectContaining({ id: 'b' }),
                expect.objectContaining({ id: 'a' }),
              ],
            },
          }),
        );
      }),
    ));
});
