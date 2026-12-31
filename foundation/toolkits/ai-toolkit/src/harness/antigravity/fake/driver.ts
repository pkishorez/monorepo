import {
  agent,
  type AgentContext,
  type ClientConnection,
  type ContentBlock,
  methods,
  type PromptRequest,
  type PromptResponse,
  RequestError,
  type StopReason,
} from '@agentclientprotocol/sdk/unstable';
import { Duration, Effect, Layer } from 'effect';
import { AntigravityError } from '../contract/index.ts';
import { Driver } from '../shared/index.ts';
import type { Reply } from '../../shared/index.ts';
import type { Agent, Recording, Step } from './recordings/index.ts';
import { askedOf, makeSpeaker, type Given } from './speaker.ts';

export interface Options {
  readonly agent: Agent;
  readonly recordings: Readonly<Record<string, Recording>>;
  readonly pick?: (prompt: ReadonlyArray<ContentBlock>) => string;
  /** What answers each prompt, in place of the recording picked. */
  readonly reply?: Reply;
  readonly pace?: Duration.Input;
  readonly signedIn?: boolean;
}

const named = (prompt: ReadonlyArray<ContentBlock>) => {
  const first = prompt[0];
  return first?.type === 'text' ? first.text : '';
};

const INTERNAL_ERROR = -32603;

type RunHere = <A>(effect: Effect.Effect<A>) => Promise<A>;

const makeAgent = (options: Options, run: RunHere, exit: () => void) => {
  const sleep = (millis: number) => run(Effect.sleep(millis));
  const pace = Duration.toMillis(Duration.fromInputUnsafe(options.pace ?? 0));
  const names = Object.keys(options.recordings);
  const pick = (prompt: ReadonlyArray<ContentBlock>) => {
    const name = (options.pick ?? named)(prompt);
    return (
      options.recordings[name] ??
      options.recordings[names[0] ?? ''] ?? {
        steps: [],
        response: { stopReason: 'end_turn' },
      }
    );
  };
  const given = new Map<string, Given>();
  const running = new Map<string, (reason: StopReason) => void>();
  let configOptions = options.agent.session.configOptions ?? [];

  const opened = (sessionId: string, client: AgentContext) => {
    void sleep(pace).then(() => {
      void client
        .notify(methods.client.session.update, {
          sessionId,
          update: {
            sessionUpdate: 'available_commands_update',
            availableCommands: options.agent.commands,
          },
        })
        .catch(() => undefined);
    });
    return { ...options.agent.session, configOptions };
  };

  const prompt = async (
    { sessionId, prompt }: PromptRequest,
    client: AgentContext,
  ): Promise<PromptResponse> => {
    running.get(sessionId)?.('end_turn');
    let stop: StopReason | undefined;
    const stopped = Promise.withResolvers<StopReason>();
    const mine = (reason: StopReason) => {
      stop ??= reason;
      stopped.resolve(reason);
    };
    running.set(sessionId, mine);
    const playStep = async (step: Step): Promise<unknown> => {
      if ('wait' in step)
        return Promise.race([sleep(step.wait), stopped.promise]);
      if ('exit' in step) {
        exit();
        return new Promise(() => {});
      }
      if ('update' in step)
        return client.notify(methods.client.session.update, {
          sessionId,
          update: step.update,
        });
      if ('permission' in step)
        return client.request(methods.client.session.requestPermission, {
          ...step.permission,
          sessionId,
        });
      return client.request(methods.client.elicitation.create, {
        ...step.elicitation,
        sessionId,
      });
    };
    const replay = async ({
      steps,
      response,
    }: Recording): Promise<PromptResponse> => {
      for (const step of steps) {
        await sleep(pace);
        if (stop) return { stopReason: stop };
        await playStep(step);
      }
      return response;
    };
    const speak = async (reply: Reply): Promise<PromptResponse> => {
      const speaker = makeSpeaker({
        play: (step) => Effect.promise(() => playStep(step)),
        recorded: (name) =>
          Effect.promise(async () => {
            const recording = options.recordings[name];
            if (recording !== undefined) await replay(recording);
          }),
      });
      const why = await run(
        reply(askedOf(named(prompt), given.get(sessionId) ?? {}), speaker).pipe(
          Effect.as(null),
          Effect.catch((error) => Effect.succeed(error)),
          Effect.raceFirst(Effect.promise(() => stopped.promise)),
        ),
      );
      if (stop === undefined && why !== null)
        throw new RequestError(INTERNAL_ERROR, why);
      return { stopReason: stop ?? 'end_turn' };
    };
    const recording = options.reply === undefined ? pick(prompt) : undefined;
    const response = await Promise.race([
      recording === undefined
        ? speak(options.reply ?? (() => Effect.void))
        : replay(recording),
      stopped.promise.then((stopReason) => ({ stopReason })),
    ]);
    stop ??= response.stopReason;
    if (running.get(sessionId) === mine) running.delete(sessionId);
    void sleep(pace).then(async () => {
      for (const update of recording?.after ?? []) {
        await sleep(pace);
        await client
          .notify(methods.client.session.update, { sessionId, update })
          .catch(() => undefined);
      }
    });
    return response;
  };

  return agent({ name: 'fake agy' })
    .onRequest(methods.agent.initialize, () => options.agent.initialize)
    .onRequest(methods.agent.session.new, ({ params, client }) => {
      if (options.signedIn === false) throw RequestError.authRequired();
      const sessionId = crypto.randomUUID();
      given.set(sessionId, params);
      return { sessionId, ...opened(sessionId, client) };
    })
    .onRequest(methods.agent.session.fork, ({ params, client }) => {
      const sessionId = crypto.randomUUID();
      given.set(sessionId, params);
      return { sessionId, ...opened(sessionId, client) };
    })
    .onRequest(methods.agent.session.resume, ({ params, client }) => {
      given.set(params.sessionId, params);
      return opened(params.sessionId, client);
    })
    .onRequest(methods.agent.session.list, () => options.agent.sessions)
    .onRequest(methods.agent.session.close, () => ({}))
    .onRequest(methods.agent.session.setConfigOption, ({ params }) => {
      configOptions = configOptions.map((option) =>
        option.id === params.configId && typeof params.value === 'string'
          ? { ...option, currentValue: params.value }
          : option,
      ) as typeof configOptions;
      return { configOptions };
    })
    .onNotification(methods.agent.session.cancel, ({ params }) => {
      running.get(params.sessionId)?.('cancelled');
    })
    .onRequest(methods.agent.session.prompt, ({ params, client }) =>
      prompt(params, client),
    );
};

export const layer = (options: Options) =>
  Layer.succeed(
    Driver,
    Driver.of({
      connect: (app) =>
        Effect.acquireRelease(
          Effect.map(Effect.context<never>(), (context) => {
            const held: { connection?: ClientConnection } = {};
            held.connection = app.connect(
              makeAgent(options, Effect.runPromiseWith(context), () =>
                held.connection?.close(
                  new AntigravityError({ message: 'agy exited' }),
                ),
              ),
            );
            return held.connection;
          }),
          (connection) => Effect.sync(() => connection.close()),
        ),
      usage:
        options.signedIn === false
          ? Effect.fail(new AntigravityError({ message: 'Please sign in' }))
          : Effect.succeed(options.agent.usage),
      print: (input) =>
        Effect.succeed({
          ...options.agent.print,
          conversation_id: crypto.randomUUID(),
          ...(input.jsonSchema === undefined
            ? {}
            : { json_schema: input.jsonSchema }),
        }),
    }),
  );
