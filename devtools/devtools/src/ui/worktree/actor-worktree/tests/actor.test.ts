import { Effect, Schema } from 'effect';
import type { Scope } from 'effect';
import { describe, expect, it } from 'vitest';
import { Actor, Runtime } from '@kestack/kabuki';
import { fakeProjects } from '../../../services/projects/fake/index.js';
import { Worktree } from '../index.js';

const Host = Actor.define('Host', {
  input: Schema.Struct({ path: Schema.String }),
  model: Schema.Struct({
    path: Schema.String,
    picked: Schema.Array(Schema.String),
  }),
  message: { Picked: { path: Schema.String } },
}).build({
  init: ({ path }) => ({ model: { path, picked: [] } }),
  children: {
    worktree: Actor.child(Worktree, {
      input: ({ model }) => ({ path: model.path }),
      props: ({ model }) => ({ path: model.path }),
      emits: { Picked: ({ path }) => ({ _tag: 'Picked', path }) },
    }),
  },
  on: {
    Picked: ({ path }, { model }) => ({
      model: { path, picked: [...model.picked, path] },
    }),
  },
});

const settle = Effect.promise(
  () => new Promise((done) => setTimeout(done, 20)),
);
const run = <A>(effect: Effect.Effect<A, never, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

const MAIN = '/code/kestack';
const FEAT = '/code/kestack/.claude/worktrees/feat';
const repo = () => ({
  path: MAIN,
  worktrees: [
    { path: MAIN, branch: 'main', main: true, removable: false },
    { path: FEAT, branch: 'feat', main: false, removable: true },
  ],
  branches: ['fix'],
});

const start = (path: string) =>
  Effect.gen(function* () {
    const projects = fakeProjects([repo()]);
    const app = yield* Runtime.scoped(Host, {
      input: { path },
      layer: projects.layer,
    });
    yield* settle;
    return app;
  });

describe('Worktree', () => {
  it('lists the project’s worktrees, and switches to another by Picking it', () =>
    run(
      Effect.gen(function* () {
        const app = yield* start(MAIN);
        const worktree = app.snapshot.root.children.worktree;
        expect(worktree.model.worktrees?.map((one) => one.branch)).toEqual([
          'main',
          'feat',
        ]);

        app.root.children.worktree.send({ _tag: 'Switched', path: FEAT });
        yield* settle;
        expect(app.snapshot.root.model.picked).toEqual([FEAT]);
        expect(app.snapshot.root.children.worktree.model.path).toBe(FEAT);
      }),
    ));

  it('opens a branch in a new worktree, then opens that worktree', () =>
    run(
      Effect.gen(function* () {
        const app = yield* start(MAIN);
        const worktree = app.root.children.worktree;
        worktree.send({ _tag: 'BranchesAsked' });
        yield* settle;
        expect(app.snapshot.root.children.worktree.model.branches).toEqual([
          'fix',
        ]);

        worktree.send({ _tag: 'AddAsked', branch: 'fix' });
        yield* settle;
        const made = `${MAIN}/.claude/worktrees/fix`;
        expect(app.snapshot.root.model.picked).toEqual([made]);
        expect(
          app.snapshot.root.children.worktree.model.worktrees?.map(
            (one) => one.path,
          ),
        ).toEqual([MAIN, FEAT, made]);
      }),
    ));

  it('removes a worktree it made, then opens the main one', () =>
    run(
      Effect.gen(function* () {
        const app = yield* start(FEAT);
        app.root.children.worktree.send({ _tag: 'RemoveAsked' });
        yield* settle;
        expect(app.snapshot.root.model.picked).toEqual([MAIN]);
        expect(
          app.snapshot.root.children.worktree.model.worktrees?.map(
            (one) => one.path,
          ),
        ).toEqual([MAIN]);
      }),
    ));

  it('refuses to remove the main worktree, and says why', () =>
    run(
      Effect.gen(function* () {
        const app = yield* start(MAIN);
        app.root.children.worktree.send({ _tag: 'RemoveAsked' });
        yield* settle;
        expect(app.snapshot.root.children.worktree.state).toEqual({
          _tag: 'Viewing',
          refusal: 'DevTools removes only the worktrees it made.',
        });
        expect(app.snapshot.root.model.picked).toEqual([]);
      }),
    ));

  it('says when the folder is not a worktree', () =>
    run(
      Effect.gen(function* () {
        const app = yield* start('/tmp/nothing');
        expect(app.snapshot.root.children.worktree.state).toEqual({
          _tag: 'Unreadable',
          message: '/tmp/nothing is not in a git repository.',
        });
      }),
    ));
});
