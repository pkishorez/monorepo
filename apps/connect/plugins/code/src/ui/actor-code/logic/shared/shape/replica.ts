import { Cause, Effect, Exit, Schema, Stream } from 'effect';
import type { InitialQueryBuilder } from '@tanstack/db';
import { atOf, PluginUi } from '@kestack/connect/plugin/ui';
import { oldToNew, Replica, type Wire } from '@kestack/std-toolkit/replica';
import { CodePlugin, Project, Session } from '@kestack/connect-plugin-code/api';

class Unreachable extends Error {
  constructor() {
    super('Couldn’t reach its Computer, so nothing changed. Try again.');
  }
}

export const codeAt = (key: string) =>
  Effect.flatMap(PluginUi.rpc(CodePlugin), (rpc) => rpc.at(atOf(key))).pipe(
    Effect.flatMap((code) =>
      code === null ? Effect.fail(new Unreachable()) : Effect.succeed(code),
    ),
  );

const tagOf = (error: unknown) =>
  typeof error === 'object' && error !== null && '_tag' in error
    ? String(error._tag)
    : null;

const fieldOf = (error: unknown, field: string) =>
  typeof error === 'object' && error !== null && field in error
    ? String((error as Record<string, unknown>)[field])
    : '';

export const plainly = (error: unknown) => {
  switch (tagOf(error)) {
    case 'SessionNotFound':
      return new Error('This Session is gone from its Computer.');
    case 'ProjectNotFound':
      return new Error('This Project is gone from its Computer.');
    case 'FolderNotFound':
      return new Error('That folder isn’t there any more.');
    case 'OutsideHome':
      return new Error('Code opens only folders inside your home folder.');
    case 'FolderUnreadable':
      return new Error(`Couldn’t read that folder. ${fieldOf(error, 'why')}`);
    case 'FolderExists':
      return new Error('A folder of that name is already there.');
    case 'InvalidFolderName':
      return new Error(fieldOf(error, 'why'));
    case 'QuestionNotAsked':
      return new Error('That question isn’t open any more.');
    case 'NotForkable':
    case 'HarnessNotReady':
    case 'HarnessFailed':
    case 'GitFailed':
    case 'WhereBlocked':
      return new Error(fieldOf(error, 'why'));
    case 'HarnessNotEnabled':
      return new Error('Enable it first.');
    default:
      return new Unreachable();
  }
};

export const failedOf = (exit: Exit.Exit<unknown, unknown>) => {
  if (Exit.isSuccess(exit)) return null;
  const error = Cause.squash(exit.cause);
  return error instanceof Error ? error.message : String(error);
};

const decodeSession = Schema.decodeUnknownEffect(Session.entity);
export const encodeSession = Schema.encodeEffect(Session.entity);
const decodeProject = Schema.decodeUnknownEffect(Project.entity);
const encodeProject = Schema.encodeEffect(Project.entity);

type From = { readonly key: string; readonly after: Wire | null };

const sessionsOn = ({ key, after }: From) =>
  Stream.unwrap(
    Effect.gen(function* () {
      const code = yield* codeAt(key);
      const cursor = after === null ? null : yield* decodeSession(after);
      return code
        .Sessions({ '>': cursor })
        .pipe(
          Stream.mapEffect((batch) =>
            Effect.forEach(batch, (each) => encodeSession(each)),
          ),
        );
    }),
  );

const projectsOn = ({ key, after }: From) =>
  Stream.unwrap(
    Effect.gen(function* () {
      const code = yield* codeAt(key);
      const cursor = after === null ? null : yield* decodeProject(after);
      return code
        .Projects({ '>': cursor })
        .pipe(
          Stream.mapEffect((batch) =>
            Effect.forEach(batch, (each) => encodeProject(each)),
          ),
        );
    }),
  );

export const CodeReplica = Replica.make('code', {
  key: Schema.String,
  gate: PluginUi.gate(CodePlugin),
  gcTime: '30 seconds',
  collections: {
    sessions: { schema: Session, sync: oldToNew({ subscribe: sessionsOn }) },
    projects: { schema: Project, sync: oldToNew({ subscribe: projectsOn }) },
  },
});

type Collections = ReturnType<typeof CodeReplica.at>;

const projectsOf = (q: InitialQueryBuilder, key: string, at: number) => {
  const alias = `project${at}` as 'project';
  return q
    .from({ [alias]: CodeReplica.at(key).projects } as {
      project: Collections['projects'];
    })
    .select((row) => ({ ...row[alias], key }));
};

export const Keys = Schema.Struct({ keys: Schema.Array(Schema.String) });

export const ListedProjects = Replica.read('ListedProjects', {
  uses: [CodeReplica],
  args: Keys,
  query:
    ({ keys }) =>
    (q) => {
      const [first, ...others] = keys;
      if (first === undefined)
        throw new Error(
          'ListedProjects reads the Projects of one Instance or more',
        );
      return q.unionAll(
        projectsOf(q, first, 0),
        ...others.map((key, at) => projectsOf(q, key, at + 1)),
      );
    },
});
