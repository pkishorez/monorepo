import { Effect, Layer } from 'effect';
import type { Scope } from 'effect';
import { Runtime } from '@kestack/kabuki';
import type { AnyActor } from '@kestack/kabuki/types';
import type { AppRuntime } from '@kestack/kabuki/app/types';
import { Tab, linkCalls } from './actor-tab/index.ts';
import { readProgramEnv, sessionNameIn } from './server/rpc/contract/index.ts';
import type { ProgramDial } from './server/rpc/contract/index.ts';
import { answered } from './server/rpc/session/real/index.ts';
import {
  inProgram,
  programApp,
  startRecorder,
} from './services/kabuki-session/real/index.ts';

export interface ConnectRuntimeOptions {
  readonly name: string;
}

const dial = (app: AppRuntime, { url, instance, token }: ProgramDial) =>
  Effect.gen(function* () {
    startRecorder(app);
    const link = yield* Runtime.scoped(Tab);
    link.root.send({
      _tag: 'Attached',
      served: {
        app,
        kind: 'Program',
        isOnFakes: false,
        answers: answered.pipe(Layer.provide(inProgram(app, linkCalls(link)))),
      },
      asked: {
        url,
        name: sessionNameIn(instance, app.name),
        ...(token === null ? {} : { token }),
      },
      page: '',
      isBuild: false,
    });
  });

export const connectRuntime = <A extends AnyActor>(
  runtime: Runtime<A>,
  { name }: ConnectRuntimeOptions,
): Effect.Effect<void, never, Scope.Scope> =>
  readProgramEnv.pipe(
    Effect.flatMap((asked) =>
      asked === null
        ? Effect.void
        : dial(programApp(name, runtime) as unknown as AppRuntime, asked),
    ),
    Effect.catch(({ message }) =>
      Effect.logWarning(`Not connected to Kabuki DevTools. ${message}`),
    ),
  );
