import type {
  CanUseTool,
  ElicitationResult,
  OnElicitation,
  PermissionResult,
  Options,
  PermissionMode,
  SDKMessage,
  SDKRateLimitInfo,
  SDKResultMessage,
  SDKUserMessage,
} from '@anthropic-ai/claude-agent-sdk';
import {
  Deferred,
  Duration,
  Effect,
  Equal,
  Exit,
  Queue,
  Scope,
  Stream,
} from 'effect';
import {
  ClaudeError,
  type ClaudeAnswer,
  type ClaudeRequest,
  type Live,
  type Mode,
  type Prompt,
  type Status,
} from '../contract/index.js';
import { ClaudeDriver, type Connection, type Control } from './driver.js';
import { failed } from './failed.js';
import { makeFeed, type Feed } from './feed.js';
import { Out, Own } from './out.js';
import { makeTasks } from './tasks.js';

const CANCEL_GRACE = Duration.seconds(10);

type Uuid = ReturnType<typeof crypto.randomUUID>;

interface Run {
  readonly own: boolean;
  readonly uuid: Uuid;
  readonly prompt: Prompt;
  readonly settings: Options;
  readonly log: Feed<Out, ClaudeError>;
  readonly pending: Set<string>;
  readonly steers: Set<string>;
  at: string | undefined;
  result: SDKResultMessage | undefined;
  cancelling: boolean;
}

interface Asked {
  readonly request: ClaudeRequest;
  readonly answer: (result: ClaudeAnswer) => void;
  readonly drop: (message: string) => void;
}

interface Ending {
  readonly status: Status;
  readonly error?: string;
}

export interface Instance {
  readonly start: (
    prompt: Prompt,
    mode: Mode,
    settings: Options,
  ) => Stream.Stream<Out, ClaudeError>;
  readonly respond: (
    requestId: string,
    answer: ClaudeAnswer,
  ) => Effect.Effect<void, ClaudeError>;
  readonly cancel: Effect.Effect<void>;
  readonly close: Effect.Effect<void>;
  readonly idle: () => boolean;
  readonly watch: Stream.Stream<Live>;
  readonly live: () => Live;
  readonly control: Control;
  readonly gone: Effect.Effect<void>;
}

export interface InstanceConfig {
  readonly session: string;
  readonly settings: Options;
  readonly start: Start;
  readonly tell: (own: Own) => void;
}

export type Start = Pick<
  Options,
  'resume' | 'sessionId' | 'forkSession' | 'resumeSessionAt'
>;

interface Link {
  readonly connection: Connection;
  readonly scope: Scope.Closeable;
}

const answeredBy = (
  result: SDKResultMessage,
  pending: ReadonlySet<string>,
): ReadonlyArray<string> => {
  if (result.user_message_uuids !== undefined) return result.user_message_uuids;
  if (result.user_message_uuid !== undefined) return [result.user_message_uuid];
  if (result.origin !== undefined && result.origin.kind !== 'human') return [];
  return [...pending].slice(0, 1);
};

const endingOf = (run: Run): Ending => {
  const result = run.result;
  if (run.cancelling) return { status: 'cancelled' };
  if (result === undefined)
    return { status: 'failed', error: 'Claude Code gave no result' };
  if (result.subtype === 'success' && !result.is_error)
    return { status: 'completed' };
  return {
    status: 'failed',
    error:
      (result.subtype === 'success'
        ? result.result
        : result.errors.join('\n')) || 'Claude Code stopped with an error',
  };
};

const LIVE_EFFORTS = ['low', 'medium', 'high', 'xhigh'] as const;

const liveEffort = (options: Options) =>
  LIVE_EFFORTS.find((effort) => effort === options.effort);

const restOf = (options: Options): Options => {
  const {
    effort: _effort,
    model: _model,
    permissionMode: _mode,
    allowDangerouslySkipPermissions: _allow,
    ...rest
  } = options;
  return rest;
};

const JOB_RUNS =
  'A background job is running: other settings than the model, effort and permissions need Claude Code to start again, so stop the job or wait for it';

const wakes = (message: SDKMessage): boolean =>
  message.type === 'system'
    ? message.subtype === 'init'
    : (message.type === 'assistant' || message.type === 'stream_event') &&
      message.parent_tool_use_id === null;

const isAgents = (request: ClaudeRequest): boolean =>
  'toolName' in request && request.options.agentID !== undefined;

const cancelledCommand = (message: object): string | undefined =>
  'command_uuid' in message &&
  'state' in message &&
  message.state === 'cancelled' &&
  typeof message.command_uuid === 'string'
    ? message.command_uuid
    : undefined;

const forkPointOf = (message: SDKMessage): string | undefined =>
  (message.type === 'assistant' || message.type === 'user') &&
  message.parent_tool_use_id === null
    ? message.uuid
    : undefined;

export const makeInstance = (
  config: InstanceConfig,
): Effect.Effect<Instance, ClaudeError, ClaudeDriver | Scope.Scope> =>
  Effect.gen(function* () {
    const driver = yield* ClaudeDriver;
    const scope = yield* Effect.scope;
    const watchers = makeFeed<Live>('last');
    const goneSignal = Deferred.makeUnsafe<void>();
    const requests = new Map<string, Asked>();
    const queue: Array<Run> = [];
    const changes = yield* Queue.unbounded<Run>();
    let settings = config.settings;
    let changing = false;
    let closing = false;
    let stuck = false;
    let current: Run | undefined;
    let started = false;
    let isGone = false;
    let model: string | undefined;
    let permissionMode: PermissionMode | undefined;
    let rateLimit: SDKRateLimitInfo | undefined;

    const live = (): Live => ({
      session: config.session,
      cwd: settings.cwd ?? '',
      status: !started
        ? 'starting'
        : current === undefined
          ? 'ready'
          : 'running',
      queue: queue.length,
      requests: [...requests.values()].map((asked) => asked.request),
      ...(model === undefined ? {} : { model }),
      ...(permissionMode === undefined ? {} : { permissionMode }),
      ...(rateLimit === undefined ? {} : { rateLimit }),
    });
    const changed = () => watchers.publish(live());

    const tell = (out: Out) =>
      config.tell(Own.Out({ session: config.session, out }));

    const tasks = makeTasks((job) =>
      config.tell(Own.Job({ session: config.session, job })),
    );

    const dropRequests = (
      message: string,
      which: (request: ClaudeRequest) => boolean = () => true,
    ) => {
      for (const asked of requests.values())
        if (which(asked.request)) asked.drop(message);
    };

    const ask = <A extends ClaudeAnswer>(
      request: ClaudeRequest,
      signal: AbortSignal,
      pick: (answer: ClaudeAnswer) => A | undefined,
      dropped: (message: string) => A,
    ): Promise<A> =>
      new Promise((resolve) => {
        const id = request.options.requestId;
        const settle = (result: A) => {
          if (!requests.delete(id)) return;
          changed();
          resolve(result);
        };
        const drop = (message: string) => settle(dropped(message));
        requests.set(id, {
          request,
          drop,
          answer: (result) => {
            const picked = pick(result);
            if (picked !== undefined) settle(picked);
          },
        });
        signal.addEventListener(
          'abort',
          () => drop('Claude Code stopped asking'),
          { once: true },
        );
        const out = Out.Requested({ request });
        if (current === undefined) tell(out);
        else current.log.publish(out);
        changed();
      });

    const canUseTool: CanUseTool = (toolName, input, { signal, ...options }) =>
      ask(
        { toolName, input, options },
        signal,
        (answer): PermissionResult | undefined =>
          'action' in answer ? undefined : answer,
        (message): PermissionResult => ({ behavior: 'deny', message }),
      );

    const onElicitation: OnElicitation = (elicitation, { signal, requestId }) =>
      ask(
        { elicitation, options: { requestId } },
        signal,
        (answer): ElicitationResult | undefined =>
          'action' in answer ? (answer as ElicitationResult) : undefined,
        (): ElicitationResult => ({ action: 'cancel' }),
      );

    const write = (uuid: Uuid, prompt: Prompt, steer: boolean) => {
      const message: SDKUserMessage = {
        type: 'user',
        message: { role: 'user', content: prompt },
        parent_tool_use_id: null,
        uuid,
        session_id: config.session,
        ...(steer ? { priority: 'next' as const } : {}),
      };
      link.connection.write(message);
    };

    const finish = (run: Run, ending: Ending) => {
      run.log.publish(
        Out.Ended({
          ...ending,
          ...(run.at === undefined ? {} : { at: run.at }),
          ...(run.result === undefined ? {} : { result: run.result }),
        }),
      );
      run.log.end();
    };

    const reopens = (wanted: Options): boolean =>
      stuck ||
      !Equal.equals(restOf(wanted), restOf(settings)) ||
      (wanted.effort !== settings.effort &&
        (liveEffort(wanted) === undefined ||
          liveEffort(settings) === undefined)) ||
      (wanted.permissionMode === undefined &&
        settings.permissionMode !== undefined) ||
      (wanted.allowDangerouslySkipPermissions === true &&
        settings.allowDangerouslySkipPermissions !== true);

    const refused = (wanted: Options): boolean =>
      !stuck && tasks.running() && reopens(wanted);

    const planning = () =>
      (permissionMode ?? settings.permissionMode) === 'plan';

    const changesMode = (wanted: Options): boolean =>
      wanted.permissionMode !== settings.permissionMode ||
      (wanted.permissionMode !== undefined &&
        (wanted.permissionMode === 'plan') !== planning());

    const fits = (wanted: Options): boolean =>
      !reopens(wanted) &&
      wanted.model === settings.model &&
      wanted.effort === settings.effort &&
      !changesMode(wanted);

    const begin = (run: Run) => {
      current = run;
      run.pending.add(run.uuid);
      if (refused(run.settings))
        return end(run, { status: 'failed', error: JOB_RUNS });
      if (fits(run.settings)) write(run.uuid, run.prompt, false);
      else {
        changing = true;
        Queue.offerUnsafe(changes, run);
      }
      changed();
    };

    const makeRun = (prompt: Prompt, wanted: Options, own: boolean): Run => {
      const run: Run = {
        own,
        uuid: crypto.randomUUID(),
        prompt,
        settings: wanted,
        log: makeFeed<Out, ClaudeError>('all'),
        pending: new Set(),
        steers: new Set(),
        at: undefined,
        result: undefined,
        cancelling: false,
      };
      run.log.publish(Out.Started({ session: config.session }));
      return run;
    };

    const wake = (): Run => {
      const run = makeRun('', settings, true);
      current = run;
      config.tell(Own.Run({ session: config.session, run: run.log.read }));
      changed();
      return run;
    };

    const end = (run: Run, ending: Ending) => {
      if (current !== run) return;
      current = undefined;
      dropRequests('The Run ended', (request) => stuck || !isAgents(request));
      finish(run, ending);
      const next = queue.shift();
      if (next === undefined) changed();
      else begin(next);
    };

    const gone = (error: ClaudeError, expected = false) => {
      if (isGone) return;
      isGone = true;
      const runs = [...(current === undefined ? [] : [current]), ...queue];
      current = undefined;
      queue.length = 0;
      dropRequests(error.message);
      for (const run of runs) {
        if (closing) finish(run, { status: 'cancelled' });
        else if (started)
          finish(run, { status: 'failed', error: error.message });
        else run.log.fail(error);
      }
      tasks.stopAll();
      config.tell(
        Own.Gone({
          session: config.session,
          ...(expected ? {} : { error: error.message }),
        }),
      );
      watchers.end();
      Deferred.doneUnsafe(goneSignal, Exit.void);
    };

    const onMessage = (message: SDKMessage) => {
      if (stuck) return;
      const wasStarted = started;
      started = true;
      if (message.type === 'rate_limit_event')
        rateLimit = message.rate_limit_info;
      const init = message.type === 'system' && message.subtype === 'init';
      if (init) {
        model = message.model;
        permissionMode = message.permissionMode;
      }
      const switched =
        message.type === 'system' &&
        message.subtype === 'status' &&
        message.permissionMode !== undefined &&
        message.permissionMode !== permissionMode;
      if (switched) permissionMode = message.permissionMode;
      if (
        !wasStarted ||
        init ||
        switched ||
        message.type === 'rate_limit_event'
      )
        changed();
      tasks.hear(message);
      if (current === undefined && wakes(message)) wake();
      const run = current;
      if (run === undefined) {
        tell(Out.Record({ record: message }));
        return;
      }
      if (
        message.type === 'user' &&
        'isReplay' in message &&
        run.steers.delete(message.uuid)
      )
        run.log.publish(Out.Steered({ message }));
      else run.log.publish(Out.Record({ record: message }));
      run.at = forkPointOf(message) ?? run.at;
      const dropped = cancelledCommand(message);
      if (dropped !== undefined) run.pending.delete(dropped);
      if (message.type === 'result') {
        run.result = message;
        for (const uuid of answeredBy(message, run.pending))
          run.pending.delete(uuid);
      }
      const answered = message.type === 'result';
      if (
        (run.pending.size === 0 && (answered || !run.own)) ||
        (run.cancelling && answered)
      )
        end(run, endingOf(run));
    };

    yield* Effect.addFinalizer(() =>
      Effect.sync(() =>
        gone(new ClaudeError({ message: 'Claude Code stopped' }), true),
      ),
    );

    const connect = (start: Start) =>
      Effect.gen(function* () {
        const linkScope = yield* Scope.fork(scope);
        return yield* Effect.gen(function* () {
          const connection = yield* driver.open({
            ...settings,
            ...start,
            canUseTool,
            onElicitation,
          });
          yield* Stream.runForEach(connection.messages, (message) =>
            Effect.sync(() => onMessage(message)),
          ).pipe(
            Effect.as(new ClaudeError({ message: 'Claude Code exited' })),
            Effect.catch((error) => Effect.succeed(error)),
            Effect.flatMap((error) => Effect.sync(() => gone(error))),
            Effect.forkScoped,
          );
          yield* Effect.tryPromise({
            try: () => connection.control.initializationResult(),
            catch: failed('Claude Code did not start'),
          }).pipe(
            Effect.matchEffect({
              onSuccess: () =>
                Effect.sync(() => {
                  started = true;
                  changed();
                }),
              onFailure: (error) => Effect.sync(() => gone(error)),
            }),
            Effect.forkScoped,
          );
          return { connection, scope: linkScope } satisfies Link;
        }).pipe(
          Scope.provide(linkScope),
          Effect.onError(() => Scope.close(linkScope, Exit.void)),
        );
      });

    let link: Link = yield* connect(config.start);

    const reopen = (run: Run) =>
      Effect.gen(function* () {
        yield* Scope.close(link.scope, Exit.void);
        if (current !== run) return;
        tasks.stopAll();
        stuck = false;
        settings = run.settings;
        model = undefined;
        permissionMode = undefined;
        link = yield* connect({ resume: config.session });
      });

    const control = (what: string, call: () => Promise<unknown>) =>
      Effect.tryPromise({
        try: call,
        catch: (cause) =>
          new ClaudeError({ message: `Claude Code did not ${what}`, cause }),
      });

    const adjust = (wanted: Options) =>
      Effect.gen(function* () {
        if (wanted.model !== settings.model)
          yield* control('change model', () =>
            link.connection.control.setModel(wanted.model),
          );
        const effortLevel = liveEffort(wanted);
        if (effortLevel !== undefined && wanted.effort !== settings.effort)
          yield* control('change effort', () =>
            link.connection.control.applyFlagSettings({ effortLevel }),
          );
        const mode = wanted.permissionMode;
        if (mode !== undefined && changesMode(wanted)) {
          yield* control('change permission mode', () =>
            link.connection.control.setPermissionMode(mode),
          );
          permissionMode = mode;
        }
        settings = {
          ...settings,
          model: wanted.model,
          effort: wanted.effort,
          permissionMode: mode,
        } as Options;
      });

    const change = (run: Run) =>
      Effect.gen(function* () {
        if (reopens(run.settings)) yield* reopen(run);
        else
          yield* adjust(run.settings).pipe(
            Effect.catch((error) =>
              Effect.sync(() =>
                end(run, { status: 'failed', error: error.message }),
              ),
            ),
          );
        changing = false;
        if (current !== run) return;
        if (run.cancelling) end(run, { status: 'cancelled' });
        else write(run.uuid, run.prompt, false);
        changed();
      }).pipe(Effect.catch((error) => Effect.sync(() => gone(error))));

    yield* Queue.take(changes).pipe(
      Effect.flatMap(change),
      Effect.forever,
      Effect.forkScoped,
    );
    changed();

    const instance: Instance = {
      start: (prompt, mode, wanted) => {
        const joined = current;
        if (mode === 'steer' && joined !== undefined && !joined.cancelling) {
          const uuid = crypto.randomUUID();
          joined.pending.add(uuid);
          joined.steers.add(uuid);
          write(uuid, prompt, true);
          return Stream.map(joined.log.read, (out) =>
            out._tag === 'Started'
              ? Out.Started({ session: out.session, joined: true })
              : out,
          );
        }
        if (!isGone && joined === undefined && refused(wanted))
          return Stream.fail(new ClaudeError({ message: JOB_RUNS }));
        const run = makeRun(prompt, wanted, false);
        if (isGone)
          run.log.fail(new ClaudeError({ message: 'Claude Code exited' }));
        else if (current === undefined) begin(run);
        else {
          queue.push(run);
          run.log.publish(Out.Queued({ position: queue.length }));
          changed();
        }
        return run.log.read;
      },
      respond: (requestId, answer) =>
        Effect.suspend(() => {
          const asked = requests.get(requestId);
          if (asked === undefined)
            return Effect.fail(
              new ClaudeError({
                message: `No request ${requestId} is pending`,
              }),
            );
          const fits = 'elicitation' in asked.request === 'action' in answer;
          if (!fits)
            return Effect.fail(
              new ClaudeError({
                message: `The answer does not fit request ${requestId}`,
              }),
            );
          asked.answer(answer);
          return Effect.void;
        }),
      cancel: Effect.suspend(() => {
        const run = current;
        if (run === undefined || run.cancelling) return Effect.void;
        run.cancelling = true;
        if (changing) return Effect.void;
        return Effect.tryPromise(() =>
          link.connection.control.interrupt(),
        ).pipe(
          Effect.timeoutOption(CANCEL_GRACE),
          Effect.ignore,
          Effect.andThen(
            Effect.sleep(CANCEL_GRACE).pipe(
              Effect.andThen(
                Effect.sync(() => {
                  if (current !== run) return;
                  stuck = true;
                  end(run, { status: 'cancelled' });
                }),
              ),
              Effect.forkIn(scope),
            ),
          ),
          Effect.asVoid,
        );
      }),
      close: Effect.sync(() => {
        closing = true;
        gone(new ClaudeError({ message: 'The session was closed' }), true);
      }),
      idle: () => current === undefined && (stuck || !tasks.running()),
      watch: watchers.read,
      live,
      get control() {
        return link.connection.control;
      },
      gone: Deferred.await(goneSignal),
    };
    return instance;
  });
