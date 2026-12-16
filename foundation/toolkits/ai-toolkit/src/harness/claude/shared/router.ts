import type { Options } from '@anthropic-ai/claude-agent-sdk';
import {
  Duration,
  Effect,
  Exit,
  Fiber,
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
import { makeInstance, type Instance } from './instance.js';

export interface RouterConfig {
  readonly linger?: Duration.Input;
  readonly env: Record<string, string | undefined>;
  readonly executable: string | undefined;
  readonly home?: string;
}

interface Entry {
  readonly instance: Instance;
  readonly scope: Scope.Closeable;
  refs: number;
  linger: Fiber.Fiber<void> | undefined;
}

type Start = Pick<
  Options,
  'resume' | 'sessionId' | 'forkSession' | 'resumeSessionAt'
>;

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

    const optionsOf = (
      cwd: string,
      options: ClaudeOptions | undefined,
      start: Start,
    ): Options => {
      const executable =
        options?.pathToClaudeCodeExecutable ?? config.executable;
      return {
        ...options,
        cwd,
        ...start,
        ...(executable === undefined
          ? {}
          : { pathToClaudeCodeExecutable: executable }),
        env: {
          ...(options?.env ?? config.env),
          ...(config.home === undefined
            ? {}
            : { CLAUDE_CONFIG_DIR: config.home }),
          CLAUDE_CODE_DISABLE_BACKGROUND_TASKS: '1',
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
        if (Duration.isZero(linger)) return drop(session, entry.instance);
        return Effect.sleep(linger).pipe(
          Effect.andThen(
            Effect.suspend(() =>
              entry.refs === 0 ? drop(session, entry.instance) : Effect.void,
            ),
          ),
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

    const open = (session: string, options: Options) =>
      Effect.gen(function* () {
        const instanceScope = yield* Scope.fork(scope);
        const instance = yield* makeInstance({
          session,
          cwd: options.cwd ?? '',
          options,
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

    const hold = (session: string, options: Options) =>
      Effect.acquireRelease(
        lock.withPermits(1)(
          Effect.suspend(() => {
            const found = entries.get(session);
            return Effect.flatMap(
              found === undefined
                ? open(session, options)
                : Effect.succeed(found),
              take,
            );
          }),
        ),
        (entry) => release(session, entry),
      );

    const runOn = (
      session: string,
      options: Options,
      prompt: Prompt,
      mode: Mode = 'queue',
    ) =>
      Stream.unwrap(
        Effect.uninterruptible(
          Effect.gen(function* () {
            const holder = yield* Scope.fork(scope);
            const entry = yield* hold(session, options).pipe(
              Scope.provide(holder),
              Effect.onError(() => Scope.close(holder, Exit.void)),
            );
            const out = entry.instance.start(prompt, mode);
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
            optionsOf(cwd, { persistSession: false, ...input?.options }, {}),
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
      run: (input) => {
        const session = crypto.randomUUID();
        return runOn(
          session,
          optionsOf(input.cwd, input.options, { sessionId: session }),
          input.prompt,
        );
      },
      fork: (input) => {
        const session = crypto.randomUUID();
        return runOn(
          session,
          optionsOf(input.cwd, input.options, {
            resume: input.session,
            forkSession: true,
            sessionId: session,
            ...(input.at === undefined ? {} : { resumeSessionAt: input.at }),
          }),
          input.prompt,
        );
      },
      send: (input) =>
        runOn(
          input.session,
          optionsOf(input.cwd, input.options, { resume: input.session }),
          input.prompt,
          input.mode,
        ),
      respond: (session, requestId, answer) =>
        Effect.flatMap(liveOne(session), (instance) =>
          instance.respond(requestId, answer),
        ),
      cancel: (session) =>
        Effect.flatMap(liveOne(session), (instance) => instance.cancel),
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
