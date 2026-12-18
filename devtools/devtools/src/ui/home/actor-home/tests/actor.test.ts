import { Effect, Schema } from 'effect';
import type { Scope } from 'effect';
import { describe, expect, it } from 'vitest';
import { Actor, Runtime } from '@kestack/kabuki';
import { fakeProjects } from '../../../services/projects/fake/index.js';
import { Home } from '../index.js';

const Host = Actor.define('Host', {
  model: Schema.Struct({ opened: Schema.Array(Schema.String) }),
  message: { Opened: { path: Schema.String } },
}).build({
  init: () => ({ model: { opened: [] } }),
  children: {
    home: Actor.child(Home, {
      emits: { Opened: ({ path }) => ({ _tag: 'Opened', path }) },
    }),
  },
  on: {
    Opened: ({ path }, { model }) => ({
      model: { opened: [...model.opened, path] },
    }),
  },
});

const settle = Effect.promise(
  () => new Promise((done) => setTimeout(done, 20)),
);
const run = <A>(effect: Effect.Effect<A, never, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

const repo = () => ({
  path: '/code/kestack',
  worktrees: [
    { path: '/code/kestack', branch: 'main', main: true, removable: false },
    {
      path: '/code/kestack/.claude/worktrees/feat',
      branch: 'feat',
      main: false,
      removable: true,
    },
  ],
  branches: ['fix'],
});

describe('Home', () => {
  it('opens a project from any of its worktrees, at its main one, and keeps it in Recent', () =>
    run(
      Effect.gen(function* () {
        const projects = fakeProjects([repo()]);
        const app = yield* Runtime.scoped(Host, {
          input: undefined,
          layer: projects.layer,
        });
        yield* settle;
        const home = app.root.children.home;
        expect(app.snapshot.root.children.home.model).toEqual({ recent: [] });

        home.send({
          _tag: 'OpenAsked',
          path: '/code/kestack/.claude/worktrees/feat',
        });
        yield* settle;
        expect(app.snapshot.root.model).toEqual({ opened: ['/code/kestack'] });
        expect(projects.recent).toEqual([
          { path: '/code/kestack', name: 'kestack' },
        ]);
      }),
    ));

  it('says why a folder is refused, and stays', () =>
    run(
      Effect.gen(function* () {
        const projects = fakeProjects([repo()]);
        const app = yield* Runtime.scoped(Host, {
          input: undefined,
          layer: projects.layer,
        });
        app.root.children.home.send({
          _tag: 'OpenAsked',
          path: '/tmp/nothing',
        });
        yield* settle;
        expect(app.snapshot.root.children.home.state).toEqual({
          _tag: 'Choosing',
          refusal: '/tmp/nothing is not in a git repository.',
        });
        expect(app.snapshot.root.model).toEqual({ opened: [] });
      }),
    ));
});
