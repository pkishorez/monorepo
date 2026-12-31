import type { Options } from '@anthropic-ai/claude-agent-sdk';
import {
  Duration,
  Effect,
  Exit,
  Fiber,
  PubSub,
  Scope,
  Semaphore,
  Stream,
} from 'effect';
import {
  ClaudeError,
  NotLive,
  type ClaudeOptions,
  type ClaudeService,
  type Mode,
  type Prompt,
  type StartInput,
} from '../contract/index.js';
import { checkedAbout, checkedLimits } from './about.js';
import { ClaudeDriver, type Control } from './driver.js';
import { makeInstance, type Instance, type Start } from './instance.js';
import type { Own } from './out.js';

export interface RouterConfig {
  readonly linger?: Duration.Input;
  readonly env: Record<string, string | undefined>;
  readonly executable: string | undefined;
  readonly home?: string;
  readonly skillNames?: ClaudeService['skillNames'];
}

interface Entry {
  readonly instance: Instance;
  readonly scope: Scope.Closeable;
  refs: number;
  linger: Fiber.Fiber<void> | undefined;
}

const BUSY_CHECK = Duration.seconds(1);

const INIT_TIMEOUT = Duration.seconds(30);

const attempt = <A>(what: string, run: () => Promise<A>) =>
  Effect.tryPromise({
    try: run,
    catch: (cause) =>
      new ClaudeError({ message: `Claude Code did not ${what}`, cause }),
  });

export const makeRouter = (
  config: RouterConfig,
): Effect.Effect<ClaudeService, never, ClaudeDriver | Scope.Scope> =>
  Effect.gen(function* () {
    const driver = yield* ClaudeDriver;
    const scope = yield* Effect.scope;
    const lock = yield* Semaphore.make(1);
    const linger = Duration.fromInputUnsafe(config.linger ?? '30 seconds');
    const entries = new Map<string, Entry>();
    const own = yield* PubSub.unbounded<Own>();

    const settingsOf = (
      cwd: string,
      options: ClaudeOptions | undefined,
      background = false,
    ): Options => {
      const executable =
        options?.pathToClaudeCodeExecutable ?? config.executable;
      return {
        ...options,
        cwd,
        ...(executable === undefined
          ? {}
          : { pathToClaudeCodeExecutable: executable }),
        env: {
          ...(options?.env ?? config.env),
          ...(config.home === undefined
            ? {}
            : { CLAUDE_CONFIG_DIR: config.home }),
          ...(background ? {} : { CLAUDE_CODE_DISABLE_BACKGROUND_TASKS: '1' }),
        },
        extraArgs: { ...options?.extraArgs, 'replay-user-messages': null },
      };
    };

    const drop = (session: string, instance: Instance) =>
      Effect.suspend(() => {
        const entry = entries.get(session);
        if (entry?.instance !== instance) return Effect.void;
        entries.delete(session);
        return Scope.close(entry.scope, Exit.void);
      });

    const release = (session: string, entry: Entry) =>
      Effect.suspend(() => {
        entry.refs -= 1;
        if (entry.refs > 0) return Effect.void;
        if (Duration.isZero(linger) && entry.instance.idle())
          return drop(session, entry.instance);
        const rest: Effect.Effect<void> = Effect.suspend(() => {
          const wasIdle = entry.instance.idle();
          return Effect.andThen(
            Effect.sleep(wasIdle ? linger : BUSY_CHECK),
            Effect.suspend(() => {
              if (entry.refs > 0) return Effect.void;
              return wasIdle && entry.instance.idle()
                ? drop(session, entry.instance)
                : rest;
            }),
          );
        });
        return rest.pipe(
          Effect.forkIn(scope),
          Effect.map((fiber) => {
            entry.linger = fiber;
          }),
        );
      });

    const take = (entry: Entry) =>
      Effect.suspend(() => {
        entry.refs += 1;
        const fiber = entry.linger;
        entry.linger = undefined;
        return Effect.as(
          fiber === undefined ? Effect.void : Fiber.interrupt(fiber),
          entry,
        );
      });

    const open = (session: string, settings: Options, start: Start) =>
      Effect.gen(function* () {
        const instanceScope = yield* Scope.fork(scope);
        const instance = yield* makeInstance({
          session,
          settings,
          start,
          tell: (one) => PubSub.publishUnsafe(own, one),
        }).pipe(
          Scope.provide(instanceScope),
          Effect.provideService(ClaudeDriver, driver),
          Effect.onError(() => Scope.close(instanceScope, Exit.void)),
        );
        const entry: Entry = {
          instance,
          scope: instanceScope,
          refs: 0,
          linger: undefined,
        };
        entries.set(session, entry);
        yield* instance.gone.pipe(
          Effect.andThen(drop(session, instance)),
          Effect.forkIn(scope),
        );
        return entry;
      });

    const hold = (session: string, settings: Options, start: Start) =>
      Effect.acquireRelease(
        lock.withPermits(1)(
          Effect.suspend(() => {
            const found = entries.get(session);
            return Effect.flatMap(
              found === undefined
                ? open(session, settings, start)
                : Effect.succeed(found),
              take,
            );
          }),
        ),
        (entry) => release(session, entry),
      );

    const runOn = (
      session: string,
      settings: Options,
      start: Start,
      prompt: Prompt,
      mode: Mode = 'queue',
    ) =>
      Stream.unwrap(
        Effect.uninterruptible(
          Effect.gen(function* () {
            const holder = yield* Scope.fork(scope);
            const entry = yield* hold(session, settings, start).pipe(
              Scope.provide(holder),
              Effect.onError(() => Scope.close(holder, Exit.void)),
            );
            const out = entry.instance.start(prompt, mode, settings);
            const drained = yield* Stream.runDrain(out).pipe(
              Effect.ignore,
              Effect.ensuring(Scope.close(holder, Exit.void)),
              Effect.forkIn(scope),
            );
            return Stream.concat(
              out,
              Stream.fromEffectDrain(Fiber.await(drained)),
            );
          }),
        ),
      );

    const liveOne = (session: string) =>
      Effect.suspend(() => {
        const entry = entries.get(session);
        return entry === undefined
          ? Effect.fail(new NotLive({ id: session }))
          : Effect.succeed(entry.instance);
      });

    const ask = <A>(
      session: string,
      what: string,
      call: (instance: Instance) => Promise<A>,
    ) =>
      Effect.flatMap(liveOne(session), (instance) =>
        attempt(what, () => call(instance)),
      );

    const briefly = <A>(
      input: StartInput | undefined,
      what: string,
      call: (control: Control) => Promise<A>,
    ) =>
      Effect.scoped(
        Effect.gen(function* () {
          const cwd = input?.cwd ?? (yield* driver.scratch);
          const connection = yield* driver.open(
            settingsOf(cwd, { persistSession: false, ...input?.options }),
          );
          return yield* attempt(what, () => call(connection.control));
        }),
      ).pipe(
        Effect.timeoutOrElse({
          duration: INIT_TIMEOUT,
          orElse: () =>
            Effect.fail(
              new ClaudeError({
                message: 'Claude Code took too long to start',
              }),
            ),
        }),
      );

    const sessions = driver.sessions;

    const service: ClaudeService = {
      harness: 'claude',
      skillNames: config.skillNames ?? (() => []),
      run: (input) => {
        const session = crypto.randomUUID();
        return runOn(
          session,
          settingsOf(input.cwd, input.options, input.background),
          { sessionId: session },
          input.prompt,
        );
      },
      fork: (input) => {
        const session = crypto.randomUUID();
        return runOn(
          session,
          settingsOf(input.cwd, input.options, input.background),
          {
            resume: input.session,
            forkSession: true,
            sessionId: session,
            ...(input.at === undefined ? {} : { resumeSessionAt: input.at }),
          },
          input.prompt,
        );
      },
      send: (input) =>
        runOn(
          input.session,
          settingsOf(input.cwd, input.options, input.background),
          { resume: input.session },
          input.prompt,
          input.mode,
        ),
      respond: (session, requestId, answer) =>
        Effect.flatMap(liveOne(session), (instance) =>
          instance.respond(requestId, answer),
        ),
      cancel: (session) =>
        Effect.flatMap(liveOne(session), (instance) => instance.cancel),
      stopJob: (session, job) =>
        ask(session, 'stop the job', (instance) =>
          instance.control.stopTask(job),
        ),
      close: (session) =>
        Effect.flatMap(liveOne(session), (instance) =>
          Effect.andThen(instance.close, drop(session, instance)),
        ),
      listen: Effect.map(PubSub.subscribe(own), Stream.fromSubscription),
      watch: (session) =>
        Stream.unwrap(
          Effect.suspend(() => {
            const entry = entries.get(session);
            if (entry === undefined) return Effect.succeed(Stream.empty);
            return Effect.acquireRelease(take(entry), () =>
              release(session, entry),
            ).pipe(Effect.as(entry.instance.watch));
          }),
        ),
      live: Effect.sync(() =>
        [...entries.values()].map((entry) => entry.instance.live()),
      ),

      about: (input) =>
        briefly(input, 'say what it offers', async (control) => ({
          started: await control.initializationResult(),
          usage: await control.usage(),
        })).pipe(
          Effect.flatMap(({ started, usage }) => checkedAbout(started, usage)),
        ),
      limits: (input) =>
        briefly(input, 'report its limits', (control) => control.usage()).pipe(
          Effect.flatMap(checkedLimits),
        ),
      contextUsage: (session) =>
        ask(session, 'report its context usage', (instance) =>
          instance.control.getContextUsage(),
        ),
      mcpServerStatus: (session) =>
        ask(session, 'report its MCP servers', (instance) =>
          instance.control.mcpServerStatus(),
        ),
      setModel: (session, model) =>
        ask(session, 'change model', (instance) =>
          instance.control.setModel(model),
        ),
      setPermissionMode: (session, mode) =>
        ask(session, 'change permission mode', (instance) =>
          instance.control.setPermissionMode(mode),
        ),
      applyFlagSettings: (session, settings) =>
        ask(session, 'apply the settings', (instance) =>
          instance.control.applyFlagSettings(settings),
        ),

      listSessions: (options) =>
        attempt('list sessions', () => sessions.listSessions(options)),
      sessionInfo: (session, options) =>
        attempt('read the session', () =>
          sessions.getSessionInfo(session, options),
        ),
      sessionMessages: (session, options) =>
        attempt('read the session', () =>
          sessions.getSessionMessages(session, options),
        ),
      listSubagents: (session, options) =>
        attempt('list subagents', () =>
          sessions.listSubagents(session, options),
        ),
      subagentMessages: (session, agentId, options) =>
        attempt('read the subagent', () =>
          sessions.getSubagentMessages(session, agentId, options),
        ),
      renameSession: (session, title, options) =>
        attempt('rename the session', () =>
          sessions.renameSession(session, title, options),
        ),
      tagSession: (session, tag, options) =>
        attempt('tag the session', () =>
          sessions.tagSession(session, tag, options),
        ),
      deleteSession: (session, options) =>
        attempt('delete the session', () =>
          sessions.deleteSession(session, options),
        ),
    };
    return service;
  });
