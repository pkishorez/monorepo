import { Effect, Stream } from 'effect';
import {
  type ApprovalsReviewer,
  type AskForApproval,
  type Codex,
  type CodexError,
  type NotLive as CodexNotLive,
  type Out,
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
  type RunInput,
  type Setup,
  type Status,
} from '../contract/index.ts';
import { Step, type Adapter, type Piece } from './adapter.ts';
import { requestOf } from './request.ts';
import { effortsOf } from './status.ts';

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
  fork: true,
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

const configOf = (service: CodexService, input: RunInput<'codex'>) =>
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

const defaultModel = (service: CodexService, cwd: string) =>
  Effect.map(service.config({ cwd }), (read) => read.config.model ?? '');

const threadModel = (service: CodexService, threadId: string) =>
  service.request(threadId, 'thread/read', { threadId }).pipe(
    Effect.catchTag('NotLive', () => service.read({ threadId })),
    Effect.map(({ thread }) => thread),
  );

const modeOf = (
  service: CodexService,
  input: RunInput<'codex'>,
  session: string | undefined,
) =>
  Effect.gen(function* () {
    if (input.policy === undefined) return {};
    const plan = input.policy.plan === true;
    if (!plan && session === undefined) return {};
    const { id, effort } = input.model ?? {};
    const now =
      session === undefined || id !== undefined
        ? undefined
        : yield* threadModel(service, session);
    return {
      collaborationMode: {
        mode: plan ? ('plan' as const) : ('default' as const),
        settings: {
          model: id ?? now?.model ?? (yield* defaultModel(service, input.cwd)),
          reasoning_effort: effort ?? now?.reasoningEffort ?? null,
          developer_instructions: null,
        },
      },
    };
  });

const inputOf = (input: RunInput<'codex'>): Array<UserInput> => [
  { type: 'text', text: input.prompt, text_elements: [] },
  ...(input.images ?? []).map((image): UserInput => ({
    type: 'image',
    url: `data:${image.mediaType};base64,${image.data}`,
  })),
];

const rulesOf = (input: RunInput<'codex'>) =>
  input.policy === undefined ? undefined : RULES[input.policy.level];

const prepare = (
  service: CodexService,
  input: RunInput<'codex'>,
  session: string | undefined,
) =>
  Effect.gen(function* () {
    const native = (input.native ?? {}) as Native;
    const config = {
      ...(yield* configOf(service, input)),
      ...native.thread?.config,
    };
    const mode = yield* modeOf(service, input, session);
    const rules = rulesOf(input);
    const roots = input.setup?.skills ?? [];
    const thread: Shared = {
      cwd: input.cwd,
      ...(rules === undefined
        ? {}
        : {
            sandbox: rules.sandbox,
            approvalPolicy: rules.approvalPolicy,
            approvalsReviewer: rules.approvalsReviewer,
          }),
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
      ...(rules === undefined
        ? {}
        : {
            sandboxPolicy: rules.sandboxPolicy,
            approvalPolicy: rules.approvalPolicy,
            approvalsReviewer: rules.approvalsReviewer,
          }),
      ...(input.model?.id === undefined ? {} : { model: input.model.id }),
      ...(input.model?.effort === undefined
        ? {}
        : { effort: input.model.effort }),
      ...mode,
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

const threadOf = (record: ServerNotification): string | undefined =>
  'threadId' in record.params && typeof record.params.threadId === 'string'
    ? record.params.threadId
    : undefined;

const isDelta = (record: ServerNotification) =>
  record.method.endsWith('/delta') || record.method.endsWith('Delta');

const translator = () => {
  let session = '';

  const agentOf = (record: ServerNotification) => {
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
    if (isDelta(record)) {
      const delta = deltaOf(record);
      return Step.Record({
        record,
        transient: true,
        whole: [],
        ...(delta === undefined ? {} : { delta }),
      });
    }
    return Step.Record({ record, transient: false, whole: wholeOf(record) });
  };

  const endedOf = (out: Extract<Out, { _tag: 'Ended' }>): Step => {
    const error =
      out.error === undefined
        ? undefined
        : '_tag' in out.error
          ? { message: out.error.message }
          : out.error;
    return Step.Ended({
      status: out.status,
      ...(out.at === undefined ? {} : { at: out.at }),
      ...(error === undefined ? {} : { error: error.message }),
      native: {
        status: out.status,
        ...(out.at === undefined ? {} : { at: out.at }),
        ...(out.result === undefined ? {} : { result: out.result }),
        ...(error === undefined ? {} : { error }),
      },
    });
  };

  return (out: Out): Step => {
    switch (out._tag) {
      case 'Started':
        session = out.session;
        return Step.Started({
          session: out.session,
          ...(out.joined === true ? { joined: true } : {}),
        });
      case 'Queued':
        return Step.Queued({ position: out.position });
      case 'Record':
        return recordOf(out.record);
      case 'Requested':
        return Step.Requested({
          request: requestOf(
            codex.question(out.request),
            String(out.request.id),
            out.request,
          ),
        });
      case 'Steered':
        return Step.Steered({ message: out.message });
      case 'Ended':
        return endedOf(out);
    }
  };
};

const steps = (outs: Stream.Stream<Out, CodexError>) =>
  Stream.suspend(() => {
    const step = translator();
    return outs.pipe(Stream.map(step), Stream.mapError(failed));
  });

const prepared = (
  service: CodexService,
  input: RunInput<'codex'>,
  start: (ready: Prepared) => Stream.Stream<Out, CodexError>,
  session?: string,
) =>
  Stream.unwrap(
    Effect.map(prepare(service, input, session), (ready) =>
      steps(start(ready)),
    ),
  );

const notLive =
  (session: string) =>
  (error: CodexNotLive | CodexError): NoSession | Failed =>
    error._tag === 'NotLive' ? new NoSession({ session }) : failed(error);

const statusOf = (service: CodexService): Effect.Effect<Status, Failed> =>
  service.about().pipe(
    Effect.matchEffect({
      onFailure: () => Effect.succeed<Status>({ installed: false }),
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
                  default: model.isDefault,
                })),
            };
          }),
        ),
    }),
  );

export const codexAdapter = (service: CodexService): Adapter<'codex'> => ({
  harness: 'codex',
  capabilities,
  run: (input) =>
    prepared(service, input, ({ thread, roots, turn }) =>
      service.run({ thread: { ...thread, ...roots }, turn }),
    ),
  send: (input) =>
    prepared(
      service,
      input,
      ({ thread, turn }) =>
        service.send({
          session: input.session,
          thread,
          turn,
          ...(input.mode === undefined ? {} : { mode: input.mode }),
        }),
      input.session,
    ),
  fork: (input) =>
    prepared(
      service,
      input,
      ({ thread, turn }) =>
        service.fork({
          session: input.session,
          thread: {
            ...thread,
            ...(input.at === undefined ? {} : { lastTurnId: input.at }),
          },
          turn,
        }),
      input.session,
    ),
  respond: (session, request, reply) =>
    Effect.suspend(() => {
      const native = request.native as ServerRequest;
      const answer = codex.answer(native, reply);
      if (answer === undefined)
        return Effect.fail(
          new Failed({
            message: `Codex cannot be answered on ${native.method}`,
          }),
        );
      return service
        .respond(session, native.id, answer)
        .pipe(Effect.mapError(notLive(session)));
    }),
  cancel: (session) =>
    service
      .cancel(session)
      .pipe(Effect.mapError(() => new NoSession({ session }))),
  status: statusOf(service),
});
