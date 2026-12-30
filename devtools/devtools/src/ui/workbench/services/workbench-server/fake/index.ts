import { Clock, Effect, Layer, Schema, Stream, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import {
  Browser,
  BrowserAct,
  Instance,
  inUseText,
  isAskedFor,
  isInUse,
  isOfTests,
  Project,
  ScenarioRun,
} from '../../../../../server/workbench/rpc/workbench/contract/index.js';
import { WorkbenchRefused, WorkbenchServer } from '../contract/index.js';
import {
  ALL_PROJECTS,
  APPS,
  BROWSERS,
  browserIn,
  folderList,
  INSTANCES,
  logFor,
  PROJECTS,
} from './ada.js';
import {
  SCENARIO_RUNS,
  SCENARIOS,
  withAllStopped,
  withAppsOfTests,
  withEnded,
  withPlayed,
} from './scenarios.js';
import { withStarted, withStatus, withStopped } from './instances.js';

const State = Schema.Struct({
  answers: Schema.Literals(['answer', 'held', 'down']),
  unreadable: Schema.Array(Schema.String),
  projects: Schema.Array(Project),
  instances: Schema.Array(Instance),
  secrets: Schema.Array(Schema.String),
  building: Schema.Boolean,
  browsers: Schema.Array(Browser),
  acts: Schema.Array(BrowserAct),
  downloading: Schema.Boolean,
  runs: Schema.Array(ScenarioRun),
});

type State = typeof State.Type;
type InstanceRow = typeof Instance.Type;

const Placed = Schema.Struct({
  project: Schema.String.annotate({ examples: ['monorepo'] }),
  worktree: Schema.String.annotate({ examples: ['feat-workbench'] }),
});

const answers = (to: State['answers'], description: string) =>
  Fake.control(State, Schema.Struct({}).annotate({ description }), (_, state) =>
    SubscriptionRef.update(state, (now) => ({ ...now, answers: to })),
  );

const appsKnowing = (project: string, secrets: ReadonlyArray<string>) =>
  (APPS[project] ?? []).map((app) => ({
    ...app,
    ways: app.ways.map((way) => ({
      ...way,
      missingSecrets: way.missingSecrets.filter(
        (name) => !secrets.includes(name),
      ),
    })),
  }));

const refuse = (message: string) =>
  Effect.fail(new WorkbenchRefused({ message }));

const played = (now: State, runs: State['runs']) => ({
  runs,
  ...withAppsOfTests(now, runs),
});

const refuseInUse = (instances: ReadonlyArray<InstanceRow>) => {
  const used = instances.filter(isInUse);
  return used.length === 0
    ? Effect.void
    : refuse(inUseText(used.map(({ name }) => name)));
};

const isIn =
  ({ project, worktree }: Pick<InstanceRow, 'project' | 'worktree'>) =>
  (one: InstanceRow) =>
    one.project === project && one.worktree === worktree;

export const workbenchServer = Fake.make({
  name: 'workbenchServer',
  state: State,
  initial: {
    answers: 'answer',
    unreadable: [],
    projects: PROJECTS,
    instances: INSTANCES,
    secrets: [],
    building: false,
    browsers: BROWSERS,
    acts: [],
    downloading: false,
    runs: SCENARIO_RUNS,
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
    Crash: Fake.control(
      State,
      Schema.Struct({
        id: Schema.String.annotate({
          examples: ['monorepo/feat-workbench/connect-cloud'],
        }),
      }).annotate({ description: 'A running app stops by itself' }),
      ({ id }, state) =>
        SubscriptionRef.update(state, (now) => ({
          ...now,
          instances: withStatus(
            now.instances,
            [id],
            'Failed',
            'It stopped by itself, with code 1.',
          ),
        })),
    ),
    HoldBuilds: Fake.control(
      State,
      Schema.Struct({}).annotate({
        description: 'Every build takes until it is let go',
      }),
      (_, state) =>
        SubscriptionRef.update(state, (now) => ({ ...now, building: true })),
    ),
    FinishBuilds: Fake.control(
      State,
      Schema.Struct({}).annotate({ description: 'The builds finish' }),
      (_, state) =>
        SubscriptionRef.update(state, (now) => ({
          ...now,
          building: false,
          instances: withStatus(
            now.instances,
            now.instances
              .filter(({ status }) => status === 'Starting')
              .map(({ id }) => id),
            'Running',
          ),
        })),
    ),
    CrashBrowser: Fake.control(
      State,
      Schema.Struct({
        id: Schema.String.annotate({
          examples: ['browser-1.connect-ui.feat-workbench.monorepo'],
        }),
      }).annotate({ description: 'A browser closes by itself' }),
      ({ id }, state) =>
        SubscriptionRef.update(state, (now) => ({
          ...now,
          browsers: now.browsers.map((one) =>
            one.id === id
              ? {
                  ...one,
                  status: 'Failed' as const,
                  problem: `${one.kind} closed by itself.`,
                }
              : one,
          ),
        })),
    ),
    HoldDownload: Fake.control(
      State,
      Schema.Struct({}).annotate({
        description:
          'No browser is on this computer yet, and one downloads slowly',
      }),
      (_, state) =>
        SubscriptionRef.update(state, (now) => ({ ...now, downloading: true })),
    ),
    FinishDownload: Fake.control(
      State,
      Schema.Struct({}).annotate({ description: 'The browser is downloaded' }),
      (_, state) =>
        SubscriptionRef.update(state, (now) => ({
          ...now,
          downloading: false,
          browsers: now.browsers.map((one) =>
            one.status === 'Downloading'
              ? { ...one, status: 'Open' as const }
              : one,
          ),
        })),
    ),
    PassScenario: Fake.control(
      State,
      Schema.Struct({}).annotate({
        description: 'The Scenario that plays passes, and the next one plays',
      }),
      (_, state) =>
        SubscriptionRef.update(state, (now) => ({
          ...now,
          ...played(now, withEnded(now.runs, null)),
        })),
    ),
    FailScenario: Fake.control(
      State,
      Schema.Struct({
        problem: Schema.String.annotate({
          examples: ['Nothing on the page is called “Add Todos”.'],
        }),
      }).annotate({ description: 'The Scenario that plays fails' }),
      ({ problem }, state) =>
        SubscriptionRef.update(state, (now) => ({
          ...now,
          ...played(now, withEnded(now.runs, problem)),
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
          Effect.flatMap(answered, ({ instances }) =>
            refuseInUse(instances.filter(({ project }) => project === id)),
          ),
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
        Effect.flatMap(answered, ({ projects, unreadable, secrets }) => {
          const found = projects
            .find(({ id }) => id === project)
            ?.worktrees.find(({ id }) => id === worktree);
          if (found === undefined || !found.hasWorkbench)
            return refuse(`${worktree} has no workbench.ts.`);
          return unreadable.includes(`${project}/${worktree}`)
            ? refuse(
                "Error: Cannot find module './ports.ts' imported from workbench.ts",
              )
            : Effect.succeed(appsKnowing(project, secrets));
        }),
      start: (asked) =>
        Effect.gen(function* () {
          const { instances: before, building } = yield* answered;
          const { what } = asked;
          if (what._tag === 'Instance')
            yield* refuseInUse(
              before.filter(isIn(asked)).filter((one) => isAskedFor(what, one)),
            );
          const { instances, started } = withStarted(
            before,
            APPS[asked.project] ?? [],
            asked,
          );
          yield* SubscriptionRef.update(state, (now) => ({
            ...now,
            instances: building
              ? instances
              : withStatus(instances, started, 'Running'),
          }));
          return instances.filter(({ id }) => started.includes(id));
        }),
      stop: (asked) =>
        Effect.gen(function* () {
          const { instances: before } = yield* answered;
          yield* refuseInUse(
            before
              .filter(isIn(asked))
              .filter((one) => isAskedFor(asked.what, one)),
          );
          const { instances, stopped } = withStopped(before, asked);
          yield* SubscriptionRef.update(state, (now) => ({
            ...now,
            instances,
            browsers: now.browsers.filter(
              ({ project, worktree, instance }) =>
                !stopped.includes(`${project}/${worktree}/${instance}`),
            ),
          }));
          return instances.filter(({ id }) => stopped.includes(id));
        }),
      deleteInstance: ({ project, worktree, name }) =>
        Effect.gen(function* () {
          const id = `${project}/${worktree}/${name}`;
          const { instances } = yield* answered;
          yield* refuseInUse(instances.filter((one) => one.id === id));
          yield* SubscriptionRef.update(state, (now) => ({
            ...now,
            instances: now.instances.filter((one) => one.id !== id),
          }));
          return [id];
        }),
      log: ({ project, worktree, name }) =>
        Effect.flatMap(answered, ({ instances }) => {
          const found = instances.find(
            ({ id }) => id === `${project}/${worktree}/${name}`,
          );
          if (found === undefined)
            return refuse(`There is no Instance ${name} in ${worktree}.`);
          const text = logFor(found);
          return Effect.succeed({ text, end: text.length });
        }),
      browsers: Effect.map(answered, ({ browsers }) => browsers),
      openBrowser: ({ project, worktree, name, kind }) =>
        Effect.gen(function* () {
          const { instances, browsers, downloading } = yield* answered;
          const found = instances.find(
            ({ id }) => id === `${project}/${worktree}/${name}`,
          );
          if (found?.status !== 'Running')
            return yield* refuse(`${name} is not running. Start it first.`);
          const taken = browsers
            .filter((one) => one.instance === name && one.project === project)
            .map(({ number }) => number);
          const opened = browserIn(
            found,
            {
              number: [1, 2, 3, 4].find((one) => !taken.includes(one)) ?? 5,
              kind,
            },
            downloading ? 'Downloading' : 'Open',
          );
          yield* SubscriptionRef.update(state, (now) => ({
            ...now,
            browsers: [...now.browsers, opened],
          }));
          return opened;
        }),
      closeBrowser: (id) =>
        Effect.gen(function* () {
          const { browsers, instances } = yield* answered;
          const closed = browsers.find((one) => one.id === id);
          const on = instances.find(
            (one) =>
              closed !== undefined &&
              isIn(closed)(one) &&
              one.name === closed.instance,
          );
          if (closed !== undefined && on !== undefined && isOfTests(closed, on))
            return yield* refuse(inUseText([id]));
          yield* SubscriptionRef.update(state, (now) => ({
            ...now,
            browsers: now.browsers.filter((one) => one.id !== id),
          }));
          return id;
        }),
      actInBrowser: ({ acts }) =>
        Effect.andThen(
          answered,
          SubscriptionRef.update(state, (now) => ({
            ...now,
            acts: [...now.acts, ...acts],
          })),
        ),
      scenarios: ({ project }) =>
        Effect.map(answered, () => SCENARIOS[project] ?? []),
      scenarioRuns: Effect.map(answered, ({ runs }) => runs),
      playScenarios: ({ project, worktree, scenarios }) =>
        Effect.gen(function* () {
          const { runs } = yield* answered;
          const chosen = (SCENARIOS[project] ?? []).filter(
            ({ id, group, section }) =>
              [id, group, `${group}/${section.id}`].some((name) =>
                scenarios.includes(name),
              ),
          );
          if (chosen.length === 0)
            return yield* refuse(
              `There is no Scenario ${scenarios.join(', ')}.`,
            );
          const all = withPlayed(
            runs,
            { project, worktree },
            chosen,
            yield* Clock.currentTimeMillis,
          );
          yield* SubscriptionRef.update(state, (now) => ({
            ...now,
            ...played(now, all),
          }));
          return all.slice(-chosen.length);
        }),
      stopScenarios: Effect.gen(function* () {
        const { runs } = yield* answered;
        const stopped = withAllStopped(runs);
        yield* SubscriptionRef.update(state, (now) => ({
          ...now,
          ...played(now, stopped),
        }));
        return stopped.filter((run, at) => run !== runs[at]);
      }),
      keepSecrets: ({ values }) =>
        Effect.andThen(
          answered,
          SubscriptionRef.update(state, (now) => ({
            ...now,
            secrets: [...now.secrets, ...Object.keys(values)],
          })),
        ),
    });
  },
});
