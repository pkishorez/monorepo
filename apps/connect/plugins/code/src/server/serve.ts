import { Context, Effect, Layer } from 'effect';
import { Plugin, type PluginHost } from '@kestack/connect-plugin';
import { CodeApi } from '../plugin.ts';
import { codeTable } from './db/index.ts';
import { Harnesses } from './services/harnesses/contract/index.ts';
import { type Edges, HarnessesReal } from './services/harnesses/real/index.ts';
import { Projects } from './services/projects/contract/index.ts';
import { ProjectsReal } from './services/projects/real/index.ts';
import { Sessions } from './services/sessions/contract/index.ts';
import { SessionsReal } from './services/sessions/real/index.ts';
import { Store, type StoreService } from './services/store/contract/index.ts';
import { StoreReal } from './services/store/real/index.ts';

export const serveCode = <E>(
  edges: Layer.Layer<Edges, E, PluginHost>,
  seed: (store: StoreService) => Effect.Effect<void> = () => Effect.void,
) =>
  Effect.gen(function* () {
    yield* Plugin.status('Opening its Sessions');
    const given = yield* Layer.build(edges);
    const table = yield* Plugin.table(codeTable);
    const stored = yield* Layer.build(
      StoreReal.pipe(Layer.provide(Layer.succeedContext(table))),
    );
    yield* Effect.forkScoped(seed(Context.get(stored, Store)));
    const services = yield* Layer.build(
      SessionsReal.pipe(
        Layer.provideMerge(ProjectsReal),
        Layer.provideMerge(HarnessesReal),
        Layer.provide(Layer.succeedContext(Context.merge(given, stored))),
      ),
    );
    const harnesses = Context.get(services, Harnesses);
    const projects = Context.get(services, Projects);
    const sessions = Context.get(services, Sessions);
    return {
      api: CodeApi.of({
        Harnesses: () => harnesses.cards,
        CheckHarnesses: () => harnesses.check,
        EnableHarness: ({ harness }) => harnesses.enable(harness),
        DisableHarness: ({ harness }) => harnesses.disable(harness),
        TestHarness: ({ harness }) => harnesses.test(harness),
        Skills: ({ project, harness }) => sessions.skills(project, harness),
        Projects: ({ '>': after }) => projects.list(after),
        ListFolder: ({ path, query }) => projects.listFolder(path, query),
        CreateFolder: ({ parent, name }) => projects.createFolder(parent, name),
        OpenProject: ({ path }) => projects.open(path),
        Branches: ({ project }) => projects.branches(project),
        Sessions: ({ '>': after }) => sessions.list(after),
        SettledSessions: ({ before }) => sessions.settled(before),
        Session: ({ session }) => sessions.one(session),
        Messages: ({ session, before }) => sessions.messages(session, before),
        LiveMessages: ({ session, after }) => sessions.live(session, after),
        WholeMessage: ({ session, id }) => sessions.whole(session, id),
        Settle: ({ session }) => sessions.settle(session),
        Unsettle: ({ session }) => sessions.unsettle(session),
        StartSession: (input) => sessions.start(input),
        Send: (input) => sessions.send(input),
        Stop: ({ session }) => sessions.stop(session),
        Questions: ({ session }) => sessions.questions(session),
        Answer: ({ session, request, reply }) =>
          sessions.answer(session, request, reply),
        Aside: ({ session, text }) => sessions.aside(session, text),
        Fork: ({ session, id, at }) => sessions.fork(session, id, at),
      }),
    };
  });
