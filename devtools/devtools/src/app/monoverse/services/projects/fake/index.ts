import { Effect, Layer, Schema, Stream, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';

import { ProjectEntrySchema } from '../../../server/rpc/projects/contract/index.js';
import { Projects, ProjectsProblem } from '../contract/index.js';
import { contentsOf, plainContents } from './contents.js';
import { kindAt, listingAt } from './folders.js';
import { branches, changedSince, contentOf, diffOf } from './git.js';
import { eventsOf, none, notOnDisk, storiesUnder, taken } from './shots.js';
import { NOTES, REPO, SITE, linksOf, workspaceAt } from './workspace.js';

const Asked = Schema.Literals([
  'projects',
  'adding',
  'folders',
  'project',
  'package',
  'changes',
  'file',
  'shots',
]);
type Asked = typeof Asked.Type;

const Answer = Schema.Literals(['answers', 'slow', 'fails']);

const Git = Schema.Literals(['changed', 'committed', 'none']);

const Shots = Schema.Literals(['none', 'taken']);

const Pace = Schema.Literals(['all', 'half']);

const OnDisk = Schema.Struct({
  projects: Schema.Array(ProjectEntrySchema),
  answers: Schema.Record(Schema.String, Answer),
  git: Git,
  shots: Shots,
  pace: Pace,
});
type OnDisk = typeof OnDisk.Type;

const why: Readonly<Record<Asked, string>> = {
  projects: 'Could not read the projects.',
  adding: 'Could not save the project.',
  folders: 'Could not read this folder.',
  project: 'pnpm-workspace.yaml cannot be read: bad indentation on line 3.',
  package: 'Could not read the imports of this package.',
  changes: 'Git could not answer.',
  file: 'Could not read the file: permission denied.',
  shots: 'Nothing answers at http://localhost:14600',
};

const refused = (
  message: string,
  reason: ProjectsProblem['reason'] = 'failed',
) => Effect.fail(new ProjectsProblem({ message, reason }));

export const projectsFake = Fake.make({
  name: 'projects',
  state: OnDisk,
  initial: {
    projects: [
      { id: 'kestack', path: REPO, name: 'kestack', addedAt: 3 },
      { id: 'pocket-notes', path: NOTES, name: 'pocket-notes', addedAt: 2 },
      { id: 'old-site', path: SITE, name: 'old-site', addedAt: 1 },
    ],
    answers: {},
    git: 'changed',
    shots: 'taken',
    pace: 'all',
  } satisfies OnDisk,
  controls: {
    SetAnswer: Fake.control(
      OnDisk,
      Schema.Struct({ of: Asked, to: Answer }).annotate({
        description:
          'How the DevTools server answers one kind of question: at once, not until it is set to answer, or with a failure.',
      }),
      ({ of, to }, state) =>
        SubscriptionRef.update(state, (now) => ({
          ...now,
          answers: { ...now.answers, [of]: to },
        })),
    ),
    ForgetProjects: Fake.control(
      OnDisk,
      Schema.Struct({}).annotate({
        description: 'No project was ever opened in Monoverse.',
      }),
      (_, state) =>
        SubscriptionRef.update(state, (now) => ({ ...now, projects: [] })),
    ),
    SetGit: Fake.control(
      OnDisk,
      Schema.Struct({ git: Git }).annotate({
        description:
          'Whether the projects have changes git has not committed, have none, or are not in git at all.',
      }),
      ({ git }, state) =>
        SubscriptionRef.update(state, (now) => ({ ...now, git })),
    ),
    SetShots: Fake.control(
      OnDisk,
      Schema.Struct({ shots: Shots }).annotate({
        description:
          'Whether pictures of the hub’s Stories were taken before, or never.',
      }),
      ({ shots }, state) =>
        SubscriptionRef.update(state, (now) => ({ ...now, shots })),
    ),
    SetPace: Fake.control(
      OnDisk,
      Schema.Struct({ pace: Pace }).annotate({
        description:
          'Whether taking pictures runs to its end, or stops half way until it is set to run to its end.',
      }),
      ({ pace }, state) =>
        SubscriptionRef.update(state, (now) => ({ ...now, pace })),
    ),
  },
  layer: (state) => {
    const finished = SubscriptionRef.changes(state).pipe(
      Stream.filter(({ pace }) => pace === 'all'),
      Stream.runHead,
    );
    const asked = (of: Asked) =>
      SubscriptionRef.changes(state).pipe(
        Stream.filter((now) => now.answers[of] !== 'slow'),
        Stream.runHead,
        Effect.flatMap((now) =>
          now._tag === 'Some' && now.value.answers[of] !== 'fails'
            ? Effect.succeed(now.value)
            : refused(why[of]),
        ),
      );
    const inGit = Effect.flatMap(SubscriptionRef.get(state), ({ git }) =>
      git === 'none'
        ? refused('This project is not in a git repository.', 'not-git')
        : Effect.void,
    );
    const statusOf = (base: string, path: string) =>
      changedSince(base).find((change) => change.path === path)?.status;
    return Layer.succeed(Projects)({
      projects: () => Effect.map(asked('projects'), ({ projects }) => projects),
      addProject: ({ path, was }) =>
        Effect.gen(function* () {
          yield* asked('adding');
          const name = path.slice(path.lastIndexOf('/') + 1);
          if (kindAt(path) === null)
            return yield* refused(
              `${name} has no package.json, so it is neither a monorepo nor a package.`,
            );
          const project = { id: name, path, name, addedAt: 4, ...was };
          yield* SubscriptionRef.update(state, (now) => ({
            ...now,
            projects: [
              project,
              ...now.projects.filter((one) => one.path !== path),
            ],
          }));
          return project;
        }),
      removeProject: ({ id }) =>
        Effect.as(
          SubscriptionRef.update(state, (now) => ({
            ...now,
            projects: now.projects.filter((one) => one.id !== id),
          })),
          { removed: true },
        ),
      listFolders: ({ path, query, hidden }) =>
        Effect.map(asked('folders'), () => listingAt(path, query, hidden)),
      analyse: ({ root }) =>
        Effect.gen(function* () {
          yield* asked('project');
          if (root === SITE)
            return yield* refused('~/code/old-site does not exist.', 'missing');
          const workspace = workspaceAt(root);
          return { workspace, links: linksOf(workspace), cycles: [] };
        }),
      readPackage: ({ path }) =>
        Effect.map(
          asked('package'),
          () => contentsOf(path) ?? plainContents(path),
        ),
      branches: () => Effect.as(inGit, branches),
      changes: ({ root, base }) =>
        Effect.gen(function* () {
          yield* inGit;
          const { git } = yield* asked('changes');
          return {
            baseRef: base,
            files: git === 'changed' && root === REPO ? changedSince(base) : [],
          };
        }),
      readFile: ({ path }) =>
        Effect.map(asked('file'), () =>
          path.endsWith('.png')
            ? { path, content: '', binary: true }
            : { path, content: contentOf(path) },
        ),
      fileDiff: ({ base, path }) =>
        Effect.map(asked('file'), () =>
          diffOf(path, statusOf(base, path) ?? 'modified'),
        ),
      lookAtShots: ({ branch }) =>
        Effect.map(asked('shots'), ({ shots }) => {
          const known = branches.branches.find(({ name }) => name === branch);
          if (branch !== null && known?.worktree === null) return notOnDisk;
          return shots === 'taken' ? taken : none;
        }),
      takeShots: ({ story }) =>
        Stream.unwrap(
          Effect.map(asked('shots'), () => {
            const stories = storiesUnder(story);
            const events = stories.flatMap(eventsOf);
            const half = Math.ceil(events.length / 2);
            return Stream.make({
              _tag: 'Listed' as const,
              stories: stories.map(({ id, name, depth }) => ({
                id,
                name,
                depth,
              })),
            }).pipe(
              Stream.concat(Stream.fromIterable(events.slice(0, half))),
              Stream.concat(
                Stream.unwrap(
                  Effect.as(finished, Stream.fromIterable(events.slice(half))),
                ),
              ),
            );
          }),
        ),
    });
  },
});
