import { Effect, Layer, Schema, Stream, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import {
  Instance,
  Project,
} from '../../../../../server/workbench/rpc/workbench/contract/index.js';
import { WorkbenchRefused, WorkbenchServer } from '../contract/index.js';
import { ALL_PROJECTS, APPS, folderList, INSTANCES, PROJECTS } from './ada.js';

const State = Schema.Struct({
  answers: Schema.Literals(['answer', 'held', 'down']),
  unreadable: Schema.Array(Schema.String),
  projects: Schema.Array(Project),
  instances: Schema.Array(Instance),
});

type State = typeof State.Type;

const Placed = Schema.Struct({
  project: Schema.String.annotate({ examples: ['monorepo'] }),
  worktree: Schema.String.annotate({ examples: ['feat-workbench'] }),
});

const answers = (to: State['answers'], description: string) =>
  Fake.control(State, Schema.Struct({}).annotate({ description }), (_, state) =>
    SubscriptionRef.update(state, (now) => ({ ...now, answers: to })),
  );

const refuse = (message: string) =>
  Effect.fail(new WorkbenchRefused({ message }));

export const workbenchServer = Fake.make({
  name: 'workbenchServer',
  state: State,
  initial: {
    answers: 'answer',
    unreadable: [],
    projects: PROJECTS,
    instances: INSTANCES,
  },
  controls: {
    DeleteWorktree: Fake.control(
      State,
      Placed.annotate({ description: 'A worktree is deleted from the disk' }),
      ({ project, worktree }, state) =>
        SubscriptionRef.update(state, (now) => ({
          ...now,
          projects: now.projects.map((one) =>
            one.id === project
              ? {
                  ...one,
                  worktrees: one.worktrees.filter(({ id }) => id !== worktree),
                }
              : one,
          ),
        })),
    ),
    BreakWorkbench: Fake.control(
      State,
      Placed.annotate({
        description: 'A mistake is saved in the workbench.ts of a worktree',
      }),
      ({ project, worktree }, state) =>
        SubscriptionRef.update(state, (now) => ({
          ...now,
          unreadable: [...now.unreadable, `${project}/${worktree}`],
        })),
    ),
    HoldAnswers: answers('held', 'Holds back every answer, until let go'),
    Answer: answers('answer', 'DevTools answers'),
    StopAnswering: answers('down', 'DevTools stops running'),
  },
  layer: (state) => {
    const answered = Effect.gen(function* () {
      yield* SubscriptionRef.changes(state).pipe(
        Stream.filter(({ answers: how }) => how !== 'held'),
        Stream.runHead,
      );
      const now = yield* SubscriptionRef.get(state);
      return now.answers === 'down'
        ? yield* refuse('DevTools isn’t running.')
        : now;
    });
    return Layer.succeed(WorkbenchServer)({
      projects: Effect.map(answered, ({ projects }) => projects),
      instances: Effect.map(answered, ({ instances }) => instances),
      folders: (path) =>
        Effect.flatMap(answered, () => {
          const list = folderList(path);
          return list === null
            ? refuse(`${path} is not there any more.`)
            : Effect.succeed(list);
        }),
      addProject: (folder) =>
        Effect.gen(function* () {
          yield* answered;
          const added = ALL_PROJECTS.find(({ path }) => path === folder);
          if (added === undefined)
            return yield* refuse(`${folder} is not a git repository.`);
          yield* SubscriptionRef.update(state, (now) => ({
            ...now,
            projects: [
              ...now.projects.filter(({ id }) => id !== added.id),
              added,
            ],
          }));
          return added;
        }),
      removeProject: (id) =>
        Effect.andThen(
          answered,
          SubscriptionRef.update(state, (now) => ({
            ...now,
            projects: now.projects.filter((project) => project.id !== id),
            instances: now.instances.map((instance) =>
              instance.project === id
                ? { ...instance, status: 'Stopped' as const }
                : instance,
            ),
          })),
        ),
      apps: ({ project, worktree }) =>
        Effect.flatMap(answered, ({ projects, unreadable }) => {
          const found = projects
            .find(({ id }) => id === project)
            ?.worktrees.find(({ id }) => id === worktree);
          if (found === undefined || !found.hasWorkbench)
            return refuse(`${worktree} has no workbench.ts.`);
          return unreadable.includes(`${project}/${worktree}`)
            ? refuse(
                "Error: Cannot find module './ports.ts' imported from workbench.ts",
              )
            : Effect.succeed(APPS[project] ?? []);
        }),
      changeInstances: ({ added, changed, removed }) =>
        Effect.gen(function* () {
          yield* answered;
          const next = [...added, ...changed];
          if (next.some(({ status }) => status === 'Running'))
            yield* Effect.sleep('1200 millis');
          yield* SubscriptionRef.update(state, (now) => ({
            ...now,
            instances: [
              ...now.instances.filter(
                ({ id }) =>
                  !removed.includes(id) && !next.some((one) => one.id === id),
              ),
              ...next,
            ],
          }));
        }),
    });
  },
});
