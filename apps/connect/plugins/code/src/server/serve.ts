import { Effect, Layer } from 'effect';
import { type ConnectServerHost, Plugin } from '@kestack/connect-plugin';
import { Runtime } from '@kestack/kabuki';
import { CodeApi } from '../contract/index.ts';
import { Code } from './actor-code/index.ts';
import { type CodeTable, codeTable } from './db/index.ts';
import type { Disk } from './services/disk/contract/index.ts';
import type { Git } from './services/git/contract/index.ts';
import type { Harnesses } from './services/harnesses/contract/index.ts';

export type Services = Disk | Git | Harnesses;

export const serveCode = <E>(
  services: Layer.Layer<Services, E, ConnectServerHost>,
  seed: Effect.Effect<void, never, CodeTable> = Effect.void,
) =>
  Effect.gen(function* () {
    yield* Plugin.status('Opening its Sessions');
    const table = Layer.succeedContext(yield* Plugin.table(codeTable));
    const given = Layer.succeedContext(yield* Layer.build(services));
    yield* Effect.forkScoped(Effect.provide(seed, table));
    const runtime = yield* Runtime.scoped(Code, {
      layer: Layer.merge(table, given),
    });
    const read = yield* runtime.root.until(
      ({ state }) => state._tag !== 'Opening',
    );
    if (read.state._tag === 'Failed')
      return yield* Plugin.cannotRun(read.state.why);
    const code = runtime.root.operations;
    return {
      api: CodeApi.of({
        Harnesses: () => Plugin.answer(code.harnesses()),
        CheckHarnesses: () => Plugin.answer(code.checkHarnesses()),
        EnableHarness: (args) => Plugin.answer(code.enableHarness(args)),
        DisableHarness: (args) => Plugin.answer(code.disableHarness(args)),
        TestHarness: (args) => Plugin.answer(code.testHarness(args)),
        Skills: (args) => Plugin.answer(code.skills(args)),
        Projects: ({ '>': after }) => Plugin.answer(code.projects({ after })),
        ListFolder: (args) => Plugin.answer(code.listFolder(args)),
        CreateFolder: (args) => Plugin.answer(code.createFolder(args)),
        OpenProject: (args) => Plugin.answer(code.openProject(args)),
        Branches: (args) => Plugin.answer(code.branches(args)),
        Sessions: ({ '>': after }) => Plugin.answer(code.sessions({ after })),
        SettledSessions: (args) => Plugin.answer(code.settledSessions(args)),
        Session: (args) => Plugin.answer(code.session(args)),
        Messages: (args) => Plugin.answer(code.messages(args)),
        LiveMessages: (args) => Plugin.answer(code.liveMessages(args)),
        WholeMessage: (args) => Plugin.answer(code.wholeMessage(args)),
        Settle: (args) => Plugin.answer(code.settle(args)),
        Unsettle: (args) => Plugin.answer(code.unsettle(args)),
        StartSession: (args) => Plugin.answer(code.startSession(args)),
        Send: (args) => Plugin.answer(code.send(args)),
        Stop: (args) => Plugin.answer(code.stop(args)),
        Questions: (args) => Plugin.answer(code.questions(args)),
        Answer: (args) => Plugin.answer(code.answer(args)),
        Aside: (args) => Plugin.answer(code.aside(args)),
        Fork: (args) => Plugin.answer(code.fork(args)),
      }),
    };
  });
