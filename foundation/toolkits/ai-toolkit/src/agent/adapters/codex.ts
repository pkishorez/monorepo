import { Duration, Effect, PlatformError, Stream } from 'effect';
import {
  type ApprovalsReviewer,
  type AskForApproval,
  type Codex,
  CodexError,
  type NotLive as CodexNotLive,
  type Out,
  type Params,
  type Result,
  type SandboxMode,
  type SandboxPolicy,
  type ServerNotification,
  type ServerRequest,
  type ThreadStartParams,
  type TurnInput,
  type UserInput,
} from '../../harness/codex/contract/index.ts';
import { codex } from '../../projection/index.ts';
import {
  Failed,
  NoSession,
  type Capabilities,
  type McpServer,
  type Policy,
  type AgentError,
  type StartInput,
  type Setup,
  type Status,
} from '../contract/index.ts';
import { Step, type Adapter, type Piece } from './adapter.ts';
import { effortsOf } from './status.ts';
import { makeTranslation } from './translate.ts';

type CodexService = Codex['Service'];

type Config = NonNullable<ThreadStartParams['config']>;

interface Rules {
  readonly sandbox: SandboxMode;
  readonly sandboxPolicy: SandboxPolicy;
  readonly approvalPolicy: AskForApproval;
  readonly approvalsReviewer: ApprovalsReviewer;
}

type Shared = Pick<
  ThreadStartParams,
  | 'cwd'
  | 'config'
  | 'sandbox'
  | 'approvalPolicy'
  | 'approvalsReviewer'
  | 'model'
  | 'developerInstructions'
>;

interface Prepared {
  readonly thread: Shared;
  readonly roots: Pick<ThreadStartParams, 'selectedCapabilityRoots'>;
  readonly turn: TurnInput;
}

interface Native {
  readonly thread?: Shared;
  readonly turn?: Partial<TurnInput>;
}

const capabilities: Capabilities = {
  steer: true,
  fork: 'any',
  jobs: true,
  always: true,
  elicitation: true,
  plan: true,
  levels: ['ask', 'edits', 'auto', 'full'],
  clean: { settings: false, skills: true, mcp: true },
};

const WRITE: SandboxPolicy = {
  type: 'workspaceWrite',
  writableRoots: [],
  networkAccess: false,
  excludeTmpdirEnvVar: false,
  excludeSlashTmp: false,
};

const RULES: Readonly<Record<Policy['level'], Rules>> = {
  ask: {
    sandbox: 'read-only',
    sandboxPolicy: { type: 'readOnly', networkAccess: false },
    approvalPolicy: 'untrusted',
    approvalsReviewer: 'user',
  },
  edits: {
    sandbox: 'workspace-write',
    sandboxPolicy: WRITE,
    approvalPolicy: 'on-request',
    approvalsReviewer: 'user',
  },
  auto: {
    sandbox: 'workspace-write',
    sandboxPolicy: WRITE,
    approvalPolicy: 'on-request',
    approvalsReviewer: 'auto_review',
  },
  full: {
    sandbox: 'danger-full-access',
    sandboxPolicy: { type: 'dangerFullAccess' },
    approvalPolicy: 'never',
    approvalsReviewer: 'user',
  },
};

const mcpOf = (server: McpServer): Config[string] =>
  'url' in server
    ? {
        url: server.url,
        ...(server.headers === undefined
          ? {}
          : { http_headers: { ...server.headers } }),
        ...(server.callTimeout === undefined
          ? {}
          : { tool_timeout_sec: Duration.toSeconds(server.callTimeout) }),
      }
    : {
        command: server.command,
        ...(server.args === undefined ? {} : { args: [...server.args] }),
        ...(server.env === undefined ? {} : { env: { ...server.env } }),
      };

const failed = (error: CodexError) =>
  new Failed({ message: error.message, cause: error });

const cleanOf = (service: CodexService, cwd: string) =>
  Effect.gen(function* () {
    const read = yield* service.config({ cwd });
    const listed = yield* service.skills({ cwds: [cwd] });
    const servers = read.config['mcp_servers'];
    const names =
      typeof servers === 'object' && servers !== null
        ? Object.keys(servers)
        : [];
    const config: Config = {
      'features.apps': false,
      'features.hooks': false,
      'features.plugins': false,
      'skills.bundled.enabled': false,
      'skills.config': listed.data.flatMap((entry) =>
        entry.skills.map((skill) => ({ path: skill.path, enabled: false })),
      ),
      ...Object.fromEntries(
        names.map((name) => [`mcp_servers.${name}.enabled`, false]),
      ),
    };
    return config;
  });

const configOf = (service: CodexService, input: StartInput<'codex'>) =>
  Effect.gen(function* () {
    const setup: Setup = input.setup ?? {};
    const clean =
      setup.defaults === 'none' ? yield* cleanOf(service, input.cwd) : {};
    return {
      ...clean,
      ...Object.fromEntries(
        Object.entries(setup.mcp ?? {}).map(([name, server]) => [
          `mcp_servers.${name}`,
          mcpOf(server),
        ]),
      ),
    } satisfies Config;
  });

const chosenModel = (
  service: CodexService,
  { model: wanted = {}, cwd }: StartInput<'codex'>,
  session: string | undefined,
) =>
  Effect.gen(function* () {
    const ask = <M extends 'config/read' | 'model/list'>(
      method: M,
      params: Params<M>,
      cold: Effect.Effect<Result<M>, CodexError>,
    ) =>
      session === undefined
        ? cold
        : service
            .request(session, method, params)
            .pipe(Effect.catchTag('NotLive', () => cold));
    const { id, effort } = wanted;
    if (id !== undefined && effort !== undefined) return { model: id, effort };
    const { config } = yield* ask(
      'config/read',
      { cwd },
      service.config({ cwd }),
    );
    const named = id ?? config.model ?? undefined;
    const level = effort ?? config.model_reasoning_effort ?? undefined;
    if (named !== undefined && level !== undefined)
      return { model: named, effort: level };
    const models = yield* ask('model/list', {}, service.models());
    const found = models.data.find((model) =>
      named === undefined ? model.isDefault : model.model === named,
    );
    const model = named ?? found?.model;
    if (model === undefined)
      return yield* new CodexError({ message: 'Codex names no default model' });
    return { model, effort: level ?? found?.defaultReasoningEffort };
  });

const settingsOf = (
  service: CodexService,
  input: StartInput<'codex'>,
  session: string | undefined,
): Effect.Effect<Partial<TurnInput>, CodexError> => {
  const { id, effort } = input.model ?? {};
  const plan = input.policy?.plan === true;
  if (session === undefined && !plan)
    return Effect.succeed({
      ...(id === undefined ? {} : { model: id }),
      ...(effort === undefined ? {} : { effort }),
    });
  return Effect.map(chosenModel(service, input, session), (chosen) => ({
    model: chosen.model,
    ...(chosen.effort === undefined ? {} : { effort: chosen.effort }),
    collaborationMode: {
      mode: plan ? 'plan' : 'default',
      settings: {
        model: chosen.model,
        reasoning_effort: chosen.effort ?? null,
        developer_instructions: null,
      },
    },
  }));
};

const inputOf = (input: StartInput<'codex'>): Array<UserInput> => [
  { type: 'text', text: input.prompt, text_elements: [] },
  ...(input.images ?? []).map((image): UserInput => ({
    type: 'image',
    url: `data:${image.mediaType};base64,${image.data}`,
  })),
];

const prepare = (
  service: CodexService,
  input: StartInput<'codex'>,
  session: string | undefined,
) =>
  Effect.gen(function* () {
    const native = (input.native ?? {}) as Native;
    const config = {
      ...(yield* configOf(service, input)),
      ...native.thread?.config,
    };
    const settings = yield* settingsOf(service, input, session);
    const { sandboxPolicy, sandbox, ...approvals } =
      RULES[input.policy?.level ?? 'ask'];
    const roots = input.setup?.skills ?? [];
    const speed = input.model?.speed;
    const thread: Shared = {
      cwd: input.cwd,
      sandbox,
      ...approvals,
      ...(input.model?.id === undefined ? {} : { model: input.model.id }),
      ...(input.setup?.instructions === undefined
        ? {}
        : { developerInstructions: input.setup.instructions }),
      ...native.thread,
      ...(Object.keys(config).length === 0 ? {} : { config }),
    };
    const turn: TurnInput = {
      input: inputOf(input),
      cwd: input.cwd,
      sandboxPolicy,
      ...approvals,
      ...settings,
      ...(speed === undefined
        ? {}
        : { serviceTier: speed === 'standard' ? 'default' : speed }),
      ...native.turn,
    };
    return {
      thread,
      roots:
        roots.length === 0
          ? {}
          : {
              selectedCapabilityRoots: roots.map((path, index) => ({
                id: `skills-${index}`,
                location: {
                  type: 'environment' as const,
                  environmentId: 'local',
                  path,
                },
              })),
            },
      turn,
    } satisfies Prepared;
  }).pipe(Effect.mapError(failed));

const threadOf = (
  record: ServerNotification | ServerRequest,
): string | undefined =>
  'threadId' in record.params && typeof record.params.threadId === 'string'
    ? record.params.threadId
    : undefined;

const isDelta = (record: ServerNotification) =>
  record.method.endsWith('/delta') || record.method.endsWith('Delta');

const translator = (session: string) => {
  const agentOf = (record: ServerNotification | ServerRequest) => {
    const thread = threadOf(record);
    return thread === undefined || thread === session ? null : thread;
  };

  const deltaOf = (record: ServerNotification): Piece | undefined => {
    const agent = agentOf(record);
    switch (record.method) {
      case 'item/agentMessage/delta':
      case 'item/plan/delta':
        return {
          block: record.params.itemId,
          channel: 'text',
          agent,
          text: record.params.delta,
        };
      case 'item/reasoning/summaryTextDelta':
        return {
          block: `${record.params.itemId}:summary:${record.params.summaryIndex}`,
          channel: 'reasoning',
          agent,
          text: record.params.delta,
        };
      case 'item/reasoning/textDelta':
        return {
          block: `${record.params.itemId}:content:${record.params.contentIndex}`,
          channel: 'reasoning',
          agent,
          text: record.params.delta,
        };
      default:
        return undefined;
    }
  };

  const wholeOf = (record: ServerNotification): ReadonlyArray<Piece> => {
    if (record.method !== 'item/completed') return [];
    const { item } = record.params;
    const agent = agentOf(record);
    switch (item.type) {
      case 'agentMessage':
      case 'plan':
        return [{ block: item.id, channel: 'text', agent, text: item.text }];
      case 'reasoning':
        return [
          ...item.summary.map((text, index) => ({
            block: `${item.id}:summary:${index}`,
            channel: 'reasoning' as const,
            agent,
            text,
          })),
          ...item.content.map((text, index) => ({
            block: `${item.id}:content:${index}`,
            channel: 'reasoning' as const,
            agent,
            text,
          })),
        ];
      default:
        return [];
    }
  };

  const recordOf = (record: ServerNotification): Step => {
    const agent = agentOf(record);
    if (isDelta(record)) {
      const delta = deltaOf(record);
      return Step.Record({
        record,
        agent,
        transient: true,
        ...(delta === undefined ? {} : { delta }),
      });
    }
    return Step.Record({
      record,
      agent,
      whole: wholeOf(record),
      ...(record.method === 'serverRequest/resolved'
        ? { settles: String(record.params.requestId) }
        : {}),
    });
  };

  return (out: Out): Step => {
    switch (out._tag) {
      case 'Started':
      case 'Queued':
        return out;
      case 'Record':
        return recordOf(out.record);
      case 'Requested':
        return Step.Requested({
          id: String(out.request.id),
          agent: agentOf(out.request),
          native: out.request,
        });
      case 'Steered':
        return Step.Steered({ native: out.message });
      case 'Ended': {
        const { status, at, error } = out;
        return Step.Ended({
          status,
          ...(at === undefined ? {} : { at }),
          ...(error === undefined ? {} : { error: error.message }),
        });
      }
    }
  };
};

const asAgentError = (error: CodexError | AgentError): AgentError =>
  error._tag === 'CodexError' ? failed(error) : error;

const notLive =
  (session: string) =>
  (error: CodexNotLive | CodexError): NoSession | Failed =>
    error._tag === 'NotLive' ? new NoSession({ session }) : failed(error);

const missing = ({ cause }: CodexError): boolean =>
  cause instanceof PlatformError.PlatformError &&
  cause.reason._tag === 'NotFound';

const statusOf = (service: CodexService): Effect.Effect<Status, Failed> =>
  service.about().pipe(
    Effect.matchEffect({
      onFailure: (error) =>
        missing(error)
          ? Effect.succeed<Status>({ installed: false })
          : Effect.fail(failed(error)),
      onSuccess: (about) =>
        Effect.all([service.account(), service.models()]).pipe(
          Effect.mapError(failed),
          Effect.map(([account, models]): Status => {
            const signed = account.account;
            const version = about.userAgent.split(' ')[0]?.split('/')[1];
            return {
              installed: true,
              ...(version === undefined ? {} : { version }),
              signedIn: signed !== null,
              ...(signed?.type === 'chatgpt' && signed.email !== null
                ? { account: signed.email }
                : {}),
              ...(signed?.type === 'chatgpt' ? { plan: signed.planType } : {}),
              models: models.data
                .filter((model) => !model.hidden)
                .map((model) => ({
                  id: model.model,
                  name: model.displayName,
                  efforts: effortsOf(
                    model.supportedReasoningEfforts.map(
                      (effort) => effort.reasoningEffort,
                    ),
                  ),
                  speeds: model.serviceTiers.map(({ id, name }) => ({
                    id,
                    name,
                  })),
                  default: model.isDefault,
                })),
            };
          }),
        ),
    }),
  );

export const codexAdapter = (service: CodexService): Adapter<'codex'> => {
  const { steps, listen } = makeTranslation(translator, asAgentError);

  const prepared = (
    input: StartInput<'codex'>,
    session: string | undefined,
    run: (ready: Prepared) => Stream.Stream<Out, CodexError>,
  ) => steps(Stream.unwrap(Effect.map(prepare(service, input, session), run)));

  return {
    harness: 'codex',
    capabilities,
    status: statusOf(service),
    start: (input) =>
      prepared(input, undefined, ({ thread, roots, turn }) =>
        service.run({ thread: { ...thread, ...roots }, turn }),
      ),
    send: (input) =>
      prepared(input, input.session, ({ thread, turn }) =>
        service.send({
          session: input.session,
          thread,
          turn,
          ...(input.mode === undefined ? {} : { mode: input.mode }),
        }),
      ),
    fork: (input) =>
      prepared(input, input.session, ({ thread, turn }) =>
        service.fork({
          session: input.session,
          thread: {
            ...thread,
            ...(input.at === undefined ? {} : { lastTurnId: input.at }),
          },
          turn,
        }),
      ),
    respond: (session, native, reply) =>
      Effect.suspend(() => {
        const request = native as ServerRequest;
        const answer = codex.answer(request, reply);
        if (answer === undefined)
          return Effect.fail(
            new Failed({
              message: `Codex cannot be answered on ${request.method}`,
            }),
          );
        return service
          .respond(session, request.id, answer)
          .pipe(Effect.mapError(notLive(session)));
      }),
    cancel: (session) =>
      service.cancel(session).pipe(Effect.mapError(notLive(session))),
    stopJob: (session, job) =>
      service.stopJob(session, job).pipe(Effect.mapError(notLive(session))),
    close: (session) =>
      service
        .close(session)
        .pipe(Effect.mapError(() => new NoSession({ session }))),
    listen: listen(service.listen),
  };
};
