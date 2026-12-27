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
import { makeFeed, type Feed } from './feed.js';
import { Out } from './out.js';

const CANCEL_GRACE = Duration.seconds(10);

type Uuid = ReturnType<typeof crypto.randomUUID>;

interface Run {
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
  readonly watch: Stream.Stream<Live>;
  readonly live: () => Live;
  readonly control: Control;
  readonly gone: Effect.Effect<void>;
}

export interface InstanceConfig {
  readonly session: string;
  readonly settings: Options;
  readonly start: Start;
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
      result.subtype === 'success' ? result.result : result.errors.join('\n'),
  };
};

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
    const reopens = yield* Queue.unbounded<Run>();
    let settings = config.settings;
    let reopening = false;
    let current: Run | undefined;
    const stale = new Set<string>();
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

    const dropRequests = (message: string) => {
      for (const asked of requests.values()) asked.drop(message);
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
        current?.log.publish(Out.Requested({ request }));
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

    const fits = (run: Run) =>
      Equal.equals(run.settings, settings) &&
      (run.settings.permissionMode !== 'plan' ||
        permissionMode === undefined ||
        permissionMode === 'plan');

    const begin = (run: Run) => {
      current = run;
      run.pending.add(run.uuid);
      if (fits(run)) write(run.uuid, run.prompt, false);
      else {
        reopening = true;
        Queue.offerUnsafe(reopens, run);
      }
      changed();
    };

    const end = (run: Run, ending: Ending) => {
      if (current !== run) return;
      current = undefined;
      dropRequests('The Run ended');
      finish(run, ending);
      const next = queue.shift();
      if (next === undefined) changed();
      else begin(next);
    };

    const gone = (error: ClaudeError) => {
      if (isGone) return;
      isGone = true;
      const runs = [...(current === undefined ? [] : [current]), ...queue];
      current = undefined;
      queue.length = 0;
      dropRequests(error.message);
      for (const run of runs) {
        if (started) finish(run, { status: 'failed', error: error.message });
        else run.log.fail(error);
      }
      watchers.end();
      Deferred.doneUnsafe(goneSignal, Exit.void);
    };

    const onMessage = (message: SDKMessage) => {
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
      if (stale.size > 0) {
        if (message.type === 'result') {
          const uuids = answeredBy(message, stale);
          const old = uuids.some((uuid) => stale.has(uuid));
          if (old) {
            for (const uuid of uuids) stale.delete(uuid);
            return;
          }
          stale.clear();
        } else if (
          message.type === 'user' &&
          'isReplay' in message &&
          current?.pending.has(message.uuid) === true
        )
          stale.clear();
        else return;
      }
      const run = current;
      if (run === undefined) return;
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
      if (
        run.pending.size === 0 ||
        (run.cancelling && message.type === 'result')
      )
        end(run, endingOf(run));
    };

    yield* Effect.addFinalizer(() =>
      Effect.sync(() =>
        gone(new ClaudeError({ message: 'Claude Code stopped' })),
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
            catch: (cause) =>
              new ClaudeError({ message: 'Claude Code did not start', cause }),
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
        stale.clear();
        settings = run.settings;
        model = undefined;
        permissionMode = undefined;
        link = yield* connect({ resume: config.session });
        reopening = false;
        if (current !== run) return;
        if (run.cancelling) end(run, { status: 'cancelled' });
        else write(run.uuid, run.prompt, false);
        changed();
      }).pipe(Effect.catch((error) => Effect.sync(() => gone(error))));

    yield* Queue.take(reopens).pipe(
      Effect.flatMap(reopen),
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
        const run: Run = {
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
        if (reopening) return Effect.void;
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
                  for (const uuid of run.pending) stale.add(uuid);
                  end(run, { status: 'cancelled' });
                }),
              ),
              Effect.forkIn(scope),
            ),
          ),
          Effect.asVoid,
        );
      }),
      watch: watchers.read,
      live,
      get control() {
        return link.connection.control;
      },
      gone: Deferred.await(goneSignal),
    };
    return instance;
  });
