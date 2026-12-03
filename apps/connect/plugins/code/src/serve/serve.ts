import { Effect, Layer } from 'effect';
import { Plugin, type PluginHost } from '@kestack/connect-plugin';
import type { Edges } from '../edges/index.ts';
import { CodeApi } from '../plugin.ts';
import { openHarnesses } from './harnesses/index.ts';
import { openProjects } from './projects/index.ts';
import { openSessions } from './sessions/index.ts';
import { openStore, type Store } from './store/index.ts';

export const serveCode = <E>(
  edges: Layer.Layer<Edges, E, PluginHost>,
  seed: (store: Store) => Effect.Effect<void> = () => Effect.void,
) =>
  Effect.gen(function* () {
    yield* Plugin.starting('opening its Sessions');
    const given = yield* Layer.build(edges);
    const store = yield* openStore;
    yield* Effect.forkScoped(seed(store));
    const harnesses = yield* openHarnesses(store.settings).pipe(
      Effect.provideContext(given),
    );
    const projects = yield* openProjects(store).pipe(
      Effect.provideContext(given),
    );
    const sessions = yield* openSessions(store, projects, harnesses).pipe(
      Effect.provideContext(given),
    );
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
