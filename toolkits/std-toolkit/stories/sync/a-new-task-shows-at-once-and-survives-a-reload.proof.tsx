import { useLiveQuery } from '@tanstack/react-db';
import { Effect, Schema } from 'effect';
import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Proof } from 'laymos/story';
import type { Entity } from '@kestack/std-toolkit/core';
import { StdTable } from '@kestack/std-toolkit/db';
import { IDB } from '@kestack/std-toolkit/db/idb';
import { EntityESchema } from '@kestack/std-toolkit/eschema';
import {
  createStdSync,
  strategy,
  type SyncStore,
} from '@kestack/std-toolkit/sync';
import { Sync } from '@kestack/std-toolkit/sync/idb';

const Task = EntityESchema.make('Task', 'taskId', {
  boardId: Schema.String,
  title: Schema.String,
  done: Schema.Boolean,
  position: Schema.Finite,
}).build();
type Task = typeof Task.Type;

const css = `
  * { box-sizing: border-box; }
  body { margin: 0; font: 18px/1.4 system-ui, sans-serif; color: #1f2933; background: #f4f5f7; }
  main { display: grid; grid-template-columns: 1fr 340px; gap: 32px; max-width: 1120px; margin: 0 auto; padding: 40px; }
  h1 { margin: 0 0 8px; font-size: 32px; }
  h2 { margin: 0 0 12px; font-size: 15px; text-transform: uppercase; letter-spacing: .06em; color: #9ca3af; }
  .status { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 24px; }
  .pill { padding: 4px 12px; border-radius: 999px; font-size: 15px; font-weight: 600; background: #e5e7eb; }
  .leader { background: #dbeafe; color: #1e40af; }
  .offline { background: #fee2e2; color: #991b1b; }
  form { display: flex; gap: 12px; margin-bottom: 20px; }
  input { flex: 1; font: inherit; padding: 12px 16px; border: 2px solid #d1d5db; border-radius: 10px; background: white; }
  button { font: inherit; font-weight: 600; padding: 12px 22px; border: 0; border-radius: 10px; background: #2563eb; color: white; cursor: pointer; }
  ul { list-style: none; margin: 0; padding: 0; }
  li { display: flex; align-items: center; gap: 16px; padding: 14px 20px; margin-bottom: 10px; background: white; border-radius: 12px; box-shadow: 0 1px 2px rgb(0 0 0 / .08); }
  li .title { flex: 1; }
  li.done .title { text-decoration: line-through; color: #9ca3af; }
  li button { padding: 6px 14px; font-size: 15px; background: #eef2ff; color: #3730a3; }
  li.done button { background: #dcfce7; color: #166534; }
  .empty { padding: 28px; text-align: center; color: #9ca3af; border: 2px dashed #d1d5db; border-radius: 12px; }
  .badge { font-size: 14px; font-weight: 600; padding: 3px 10px; border-radius: 999px; }
  .saving { background: #fef3c7; color: #92400e; }
  .saved { background: #f3f4f6; color: #4b5563; }
  .error { padding: 12px 16px; margin-bottom: 16px; border-radius: 10px; background: #fee2e2; color: #991b1b; font-weight: 600; }
  aside { padding: 20px; border-radius: 14px; background: #1f2933; color: #e5e7eb; align-self: start; }
  aside .note { margin: -8px 0 12px; font-size: 14px; color: #9ca3af; }
  aside li { background: #374151; color: white; box-shadow: none; padding: 10px 14px; font-size: 16px; }
  aside li.done .title { color: #9ca3af; }
  aside button { width: 100%; margin-top: 8px; background: #4b5563; }
`;

export default Proof.browser({
  title:
    'A task added in the browser shows up, reaches the backend, and survives a reload',
  description:
    'One Tab adds a task. It appears at once, the backend (an IndexedDB StdTable in the page, one second away) stores it, and a reload opens with it from the IndexedDB Sync Store.',
  critical: true,
  page: (root) => {
    const table = StdTable.define('board').primary('pk', 'sk').build();
    const tasks = table
      .entity(Task)
      .primary({ pk: ['boardId'] })
      .build();
    const App = StdTable.make(table, { tasks });
    const backend = IDB.bind(App, {
      mode: 'disposable',
      database: IDB.database({ databaseName: 'backend' }),
    });
    // The backend sits one second of network away; offline, a request fails after that second.
    const network = Effect.sleep('1 second').pipe(
      Effect.andThen(
        Effect.suspend(() =>
          navigator.onLine ? Effect.void : Effect.fail(new Error('offline')),
        ),
      ),
    );
    const onBoard = (after: Entity<Task> | null) =>
      App.entities.tasks
        .query(
          'primary',
          { pk: { boardId: 'work' }, '>=': null },
          { limit: 500 },
        )
        .pipe(
          Effect.map((page) =>
            page.items
              .filter((item) => after === null || item.meta._u > after.meta._u)
              .sort((a, b) => (a.meta._u < b.meta._u ? -1 : 1)),
          ),
          Effect.provide(backend.layer),
        );

    // What this tab does, so the screen can show it.
    const tab = { reads: 0, leading: new Set<string>(), error: '' };
    const store = Sync.idb();
    const watched: SyncStore = {
      ...store,
      leadership: {
        run: (key, effect) =>
          store.leadership.run(
            key,
            Effect.sync(() => tab.leading.add(key)).pipe(
              Effect.andThen(effect),
              Effect.ensuring(Effect.sync(() => tab.leading.delete(key))),
            ),
          ),
      },
    };

    const app = createStdSync({ name: 'tasks', store: watched });
    const collection = app.collection(Task, {
      sync: {
        global: strategy.oldToNew({
          fetch: ({ after }) =>
            Effect.suspend(() => {
              tab.reads += 1;
              return navigator.onLine
                ? onBoard(after)
                : Effect.fail(new Error('offline'));
            }),
          pollEvery: '500 millis',
        }),
      },
      onInsert: (items) =>
        network.pipe(
          Effect.andThen(
            Effect.forEach(items, (item) => App.entities.tasks.insert(item)),
          ),
          Effect.provide(backend.layer),
        ),
      onUpdate: ({ current, updates }) =>
        network.pipe(
          Effect.andThen(
            App.entities.tasks.getAndUpdate(
              { taskId: current.taskId, boardId: current.boardId },
              updates,
            ),
          ),
          Effect.provide(backend.layer),
        ),
    });

    const useTick = () => {
      const [, setTick] = useState(0);
      useEffect(() => {
        const timer = setInterval(() => setTick((tick) => tick + 1), 200);
        return () => clearInterval(timer);
      }, []);
    };

    const Backend = () => {
      const [stored, setStored] = useState<readonly Task[]>([]);
      useEffect(() => {
        const read = () =>
          void Effect.runPromise(onBoard(null)).then((items) =>
            setStored(
              items
                .map((item) => item.value)
                .sort((a, b) => a.position - b.position),
            ),
          );
        read();
        const timer = setInterval(read, 200);
        return () => clearInterval(timer);
      }, []);
      return (
        <aside data-testid="backend">
          <h2>Backend</h2>
          <p className="note">An IndexedDB StdTable in this browser</p>
          <p data-testid="backend-count">{stored.length} stored</p>
          <ul>
            {stored.map((task) => (
              <li
                key={task.taskId}
                className={task.done ? 'done' : ''}
                data-testid="stored"
              >
                <span className="title">{task.title}</span>
                <span>{task.done ? 'done' : 'open'}</span>
              </li>
            ))}
          </ul>
        </aside>
      );
    };

    const Board = () => {
      useTick();
      const { data } = useLiveQuery((q) => q.from({ task: collection }));
      const [title, setTitle] = useState('');
      const rows = [...data].sort((a, b) => a.position - b.position);
      const report = (persisted: Promise<unknown>) =>
        persisted.then(
          () => (tab.error = ''),
          () =>
            (tab.error =
              'Not saved: the backend is out of reach, so the change was undone'),
        );
      return (
        <main>
          <section>
            <h1>Work board</h1>
            <div className="status">
              <span className="pill" data-testid="count">
                {rows.length} {rows.length === 1 ? 'task' : 'tasks'}
              </span>
              <span
                className={`pill ${tab.leading.size > 0 ? 'leader' : ''}`}
                data-testid="role"
              >
                {tab.leading.size > 0 ? 'Leading' : 'Not leading'}
              </span>
              <span className="pill" data-testid="reads">
                Backend reads: {tab.reads}
              </span>
              <span
                className={`pill ${navigator.onLine ? '' : 'offline'}`}
                data-testid="online"
              >
                {navigator.onLine ? 'Online' : 'Offline'}
              </span>
            </div>
            {tab.error === '' ? null : (
              <p className="error" data-testid="error">
                {tab.error}
              </p>
            )}
            <form
              onSubmit={(event) => {
                event.preventDefault();
                if (title.trim() === '') return;
                void report(
                  collection
                    .insert({
                      taskId: crypto.randomUUID(),
                      boardId: 'work',
                      title,
                      done: false,
                      position: Date.now(),
                    })
                    .when('settled'),
                );
                setTitle('');
              }}
            >
              <input
                data-testid="new-task"
                placeholder="What needs doing?"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
              />
              <button type="submit">Add</button>
            </form>
            {rows.length === 0 ? (
              <p className="empty" data-testid="empty">
                No tasks yet
              </p>
            ) : (
              <ul>
                {rows.map((row) => (
                  <li
                    key={row.taskId}
                    className={row.done ? 'done' : ''}
                    data-testid="task"
                  >
                    <button
                      aria-label={`Toggle ${row.title}`}
                      onClick={() =>
                        void report(
                          collection
                            .update(row.taskId, (draft) => {
                              draft.done = !draft.done;
                            })
                            .when('settled'),
                        )
                      }
                    >
                      {row.done ? 'Done' : 'Mark done'}
                    </button>
                    <span className="title">{row.title}</span>
                    <span
                      data-testid="sync"
                      className={`badge ${row.$hasPendingWrites === true ? 'saving' : 'saved'}`}
                    >
                      {row.$hasPendingWrites === true ? 'Saving…' : 'Saved'}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <Backend />
        </main>
      );
    };

    const style = document.createElement('style');
    style.textContent = css;
    document.head.append(style);
    const reactRoot = createRoot(root);
    // The backend starts empty.
    reactRoot.render(<Board />);
    return () => {
      reactRoot.unmount();
      void app.dispose();
    };
  },
  prepare: (browser) =>
    Effect.gen(function* () {
      const tab = yield* browser.open('desktop', 'Tab 1');
      yield* tab.waitFor('The empty board is on screen', '[data-testid=empty]');
      yield* tab.waitFor(
        'Tab 1 leads the reading',
        '[data-testid=role] >> text="Leading"',
      );
      const onScreen = {
        board: yield* tab.text('[data-testid=empty]'),
        backend: yield* tab.text('[data-testid=backend-count]'),
      };
      yield* Proof.assert(
        'the board starts empty',
        onScreen.board === 'No tasks yet',
      );
      yield* Proof.assert(
        'the backend starts empty',
        onScreen.backend === '0 stored',
      );
      return { tab, onScreen };
    }),
  act: ({ tab }) =>
    Effect.gen(function* () {
      yield* tab.type('Type a task', '[data-testid=new-task]', 'Buy milk');
      yield* tab.click('Add it', 'role=button[name="Add"]');
      const atOnce = yield* tab.text('[data-testid=task]');
      const backendAtOnce = yield* tab.text('[data-testid=backend-count]');
      yield* tab.waitFor(
        'The backend confirms it',
        '[data-testid=task] >> text=Saved',
      );
      yield* tab.waitFor(
        'The backend lists it',
        '[data-testid=stored] >> text=Buy milk',
      );
      const confirmed = yield* tab.text('[data-testid=task]');
      const backend = yield* tab.text('[data-testid=stored]');
      yield* tab.raw('Reload the page', (page) =>
        (page as { reload: () => Promise<unknown> }).reload(),
      );
      yield* tab.waitFor('The board opens again', '[data-testid=task]');
      const afterReload = yield* tab.text('[data-testid=task]');
      return { atOnce, backendAtOnce, confirmed, backend, afterReload };
    }),
  verify: (seen) =>
    Effect.gen(function* () {
      yield* Proof.assert(
        'the task showed at once, still saving',
        seen.atOnce.includes('Buy milk') && seen.atOnce.includes('Saving…'),
      );
      yield* Proof.assert(
        'at that moment the backend had nothing yet',
        seen.backendAtOnce === '0 stored',
      );
      yield* Proof.assert(
        'then it showed saved, and the backend stored it',
        seen.confirmed.includes('Saved') && seen.backend.includes('Buy milk'),
      );
      yield* Proof.assert(
        'after a reload the task is still there, saved',
        seen.afterReload.includes('Buy milk') &&
          seen.afterReload.includes('Saved'),
      );
    }),
});
