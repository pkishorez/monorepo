import { Effect, Layer, Stream } from 'effect';
import { Plugin, type PluginHost } from '@kestack/connect/plugin';
import type { Edges } from '../edges/index.ts';
import { CodeApi } from '../plugin.ts';
import { openHarnesses } from './harnesses/index.ts';
import { openProjects } from './projects/index.ts';
import { openSessions } from './sessions/index.ts';
import { openStore } from './store/index.ts';

const notBuilt = (call: string, step: number) =>
  new Error(
    `${call} is not built yet: it comes in step ${step} of the code Plugin`,
  );

const later = (call: string, step: number) => () =>
  Effect.die(notBuilt(call, step));

const laterStream = (call: string, step: number) => () =>
  Stream.die(notBuilt(call, step));

export const serveCode = <E>(edges: Layer.Layer<Edges, E, PluginHost>) =>
  Effect.gen(function* () {
    yield* Plugin.starting('opening its Sessions');
    const given = yield* Layer.build(edges);
    const store = yield* openStore;
    const harnesses = yield* openHarnesses(store.settings).pipe(
      Effect.provideContext(given),
    );
    const projects = yield* openProjects(store).pipe(
      Effect.provideContext(given),
    );
    const sessions = openSessions(store);
    return {
      api: CodeApi.of({
        Harnesses: () => harnesses.cards,
        CheckHarnesses: () => harnesses.check,
        EnableHarness: ({ harness }) => harnesses.enable(harness),
        DisableHarness: ({ harness }) => harnesses.disable(harness),
        TestHarness: ({ harness }) => harnesses.test(harness),
        Skills: later('Skills', 7),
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
        Settle: ({ session }) => sessions.settle(session),
        Unsettle: ({ session }) => sessions.unsettle(session),
        StartSession: laterStream('StartSession', 7),
        Send: later('Send', 7),
        Stop: later('Stop', 7),
        Questions: laterStream('Questions', 7),
        Answer: later('Answer', 7),
        Aside: later('Aside', 7),
        Fork: later('Fork', 7),
      }),
    };
  });
