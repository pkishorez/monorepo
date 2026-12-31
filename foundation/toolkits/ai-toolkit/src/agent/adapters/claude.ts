import type {
  McpServerConfig,
  Options,
  PermissionMode,
  SDKMessage,
} from '@anthropic-ai/claude-agent-sdk';
import { Duration, Effect } from 'effect';
import {
  type ClaudeError,
  type ClaudeOptions,
  type ClaudeRequest,
  type ClaudeService,
  type NotLive as ClaudeNotLive,
  type Out,
  type Prompt,
} from '../../harness/claude/contract/index.ts';
import { claude } from '../../projection/index.ts';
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
import { makeTranslation } from './translate.ts';

const capabilities: Capabilities = {
  steer: true,
  fork: 'any',
  jobs: true,
  always: true,
  elicitation: true,
  plan: true,
  levels: ['ask', 'edits', 'auto', 'full'],
  clean: { settings: true, skills: true, mcp: true },
};

const MODES: Readonly<Record<Policy['level'], PermissionMode>> = {
  ask: 'default',
  edits: 'acceptEdits',
  auto: 'auto',
  full: 'bypassPermissions',
};

const mcpOf = (server: McpServer): McpServerConfig =>
  'url' in server
    ? {
        type: 'http',
        url: server.url,
        ...(server.headers === undefined
          ? {}
          : { headers: { ...server.headers } }),
        ...(server.callTimeout === undefined
          ? {}
          : { timeout: Duration.toMillis(server.callTimeout) }),
      }
    : {
        type: 'stdio',
        command: server.command,
        ...(server.args === undefined ? {} : { args: [...server.args] }),
        ...(server.env === undefined ? {} : { env: { ...server.env } }),
      };

const setupOf = (
  setup: Setup | undefined,
  skillNames: ClaudeService['skillNames'],
): ClaudeOptions => {
  if (setup === undefined) return {};
  const clean = setup.defaults === 'none';
  const roots = setup.skills ?? [];
  return {
    ...(clean
      ? {
          settingSources: [],
          strictMcpConfig: true,
          extraArgs: { 'no-chrome': null },
        }
      : {}),
    ...(roots.length === 0
      ? {}
      : { plugins: roots.map((path) => ({ type: 'local' as const, path })) }),
    ...(clean ? { skills: roots.flatMap(skillNames) } : {}),
    ...(setup.mcp === undefined
      ? {}
      : {
          mcpServers: Object.fromEntries(
            Object.entries(setup.mcp).map(([name, server]) => [
              name,
              mcpOf(server),
            ]),
          ),
        }),
    ...(setup.instructions === undefined
      ? {}
      : {
          systemPrompt: {
            type: 'preset',
            preset: 'claude_code',
            append: setup.instructions,
          },
        }),
  };
};

const policyOf = (policy: Policy = { level: 'ask' }): ClaudeOptions => {
  if (policy.plan === true) return { permissionMode: 'plan' };
  return {
    permissionMode: MODES[policy.level],
    ...(policy.level === 'full'
      ? { allowDangerouslySkipPermissions: true }
      : {}),
  };
};

const FAST = { id: 'fast', name: 'Fast' };

const optionsOf = (
  input: StartInput<'claude'>,
  skillNames: ClaudeService['skillNames'],
): ClaudeOptions => {
  const native = (input.native ?? {}) as ClaudeOptions;
  const setup = setupOf(input.setup, skillNames);
  return {
    ...setup,
    ...policyOf(input.policy),
    ...(input.model?.id === undefined ? {} : { model: input.model.id }),
    ...(input.model?.effort === undefined
      ? {}
      : { effort: input.model.effort }),
    ...(input.model?.speed === undefined
      ? {}
      : { settings: { fastMode: input.model.speed === FAST.id } }),
    includePartialMessages: true,
    ...native,
    ...(setup.mcpServers === undefined || native.mcpServers === undefined
      ? {}
      : { mcpServers: { ...setup.mcpServers, ...native.mcpServers } }),
    ...(setup.extraArgs === undefined || native.extraArgs === undefined
      ? {}
      : { extraArgs: { ...setup.extraArgs, ...native.extraArgs } }),
    ...(setup.plugins === undefined || native.plugins === undefined
      ? {}
      : { plugins: [...setup.plugins, ...native.plugins] }),
  } satisfies Partial<Options>;
};

const promptOf = (input: StartInput<'claude'>): Prompt =>
  input.images === undefined || input.images.length === 0
    ? input.prompt
    : [
        { type: 'text', text: input.prompt },
        ...input.images.map((image) => ({
          type: 'image' as const,
          source: {
            type: 'base64' as const,
            media_type: image.mediaType as 'image/png',
            data: image.data,
          },
        })),
      ];

const field = (value: unknown, key: string): unknown =>
  typeof value === 'object' && value !== null
    ? (value as Record<string, unknown>)[key]
    : undefined;

const translator = () => {
  const streaming = new Map<string, string>();
  const seen = new Map<string, number>();
  const agents = new Map<string, string>();

  const deltaOf = (
    record: Extract<SDKMessage, { type: 'stream_event' }>,
  ): Piece | undefined => {
    const agent = record.parent_tool_use_id;
    const key = agent ?? '';
    const event = record.event;
    const apiId = field(record, 'api_message_id');
    if (event.type === 'message_start') streaming.set(key, event.message.id);
    const message = typeof apiId === 'string' ? apiId : streaming.get(key);
    if (event.type !== 'content_block_delta' || message === undefined)
      return undefined;
    const block = `${message}:${event.index}`;
    if (event.delta.type === 'text_delta')
      return { block, channel: 'text', agent, text: event.delta.text };
    if (event.delta.type === 'thinking_delta')
      return {
        block,
        channel: 'reasoning',
        agent,
        text: event.delta.thinking,
      };
    return undefined;
  };

  const wholeOf = (
    record: Extract<SDKMessage, { type: 'assistant' }>,
  ): ReadonlyArray<Piece> => {
    const message = record.message.id;
    const first = seen.get(message) ?? 0;
    seen.set(message, first + record.message.content.length);
    return record.message.content.flatMap(
      (block, index): ReadonlyArray<Piece> => {
        const id = `${message}:${first + index}`;
        const agent = record.parent_tool_use_id;
        if (block.type === 'text')
          return [{ block: id, channel: 'text', agent, text: block.text }];
        if (block.type === 'thinking')
          return [
            { block: id, channel: 'reasoning', agent, text: block.thinking },
          ];
        return [];
      },
    );
  };

  const agentOf = (record: SDKMessage): string | null =>
    'parent_tool_use_id' in record ? record.parent_tool_use_id : null;

  const recordOf = (record: SDKMessage): Step => {
    const agent = agentOf(record);
    if (record.type === 'stream_event') {
      const delta = deltaOf(record);
      return Step.Record({
        record,
        agent,
        transient: true,
        ...(delta === undefined ? {} : { delta }),
      });
    }
    if (record.type === 'assistant')
      return Step.Record({ record, agent, whole: wholeOf(record) });
    if (record.type !== 'system') return Step.Record({ record, agent });
    if (record.subtype === 'task_started' && record.tool_use_id !== undefined)
      agents.set(record.task_id, record.tool_use_id);
    return Step.Record({
      record,
      agent,
      ...(record.subtype === 'init'
        ? { version: record.claude_code_version }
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
      case 'Requested': {
        const { request } = out;
        const task =
          'toolName' in request ? request.options.agentID : undefined;
        return Step.Requested({
          id: request.options.requestId,
          agent: task === undefined ? null : (agents.get(task) ?? task),
          native: request,
        });
      }
      case 'Steered':
        return Step.Steered({ native: out.message });
      case 'Ended': {
        const { status, at, error } = out;
        return Step.Ended({
          status,
          ...(at === undefined ? {} : { at }),
          ...(error === undefined ? {} : { error }),
        });
      }
    }
  };
};

const failed = (error: ClaudeError) =>
  new Failed({ message: error.message, cause: error });

const asAgentError = (error: ClaudeError | AgentError): AgentError =>
  error._tag === 'ClaudeError' ? failed(error) : error;

const notLive =
  (session: string) =>
  (error: ClaudeNotLive | ClaudeError): NoSession | Failed =>
    error._tag === 'NotLive' ? new NoSession({ session }) : failed(error);

const missing = (error: ClaudeError): boolean =>
  error.message.startsWith('Claude Code is not installed') ||
  (typeof error.cause === 'object' &&
    error.cause !== null &&
    'code' in error.cause &&
    error.cause.code === 'ENOENT');

export const claudeAdapter = (service: ClaudeService): Adapter<'claude'> => {
  const { steps, listen } = makeTranslation(translator, asAgentError);
  const runOf = (input: StartInput<'claude'>, background: boolean) => ({
    cwd: input.cwd,
    prompt: promptOf(input),
    options: optionsOf(input, service.skillNames),
    background,
  });
  return {
    harness: 'claude',
    capabilities,
    start: (input, background) => steps(service.run(runOf(input, background))),
    send: (input) =>
      steps(
        service.send({
          ...runOf(input, true),
          session: input.session,
          ...(input.mode === undefined ? {} : { mode: input.mode }),
        }),
      ),
    fork: (input) =>
      steps(
        service.fork({
          ...runOf(input, true),
          session: input.session,
          ...(input.at === undefined ? {} : { at: input.at }),
        }),
      ),
    respond: (session, native, reply) =>
      Effect.suspend(() => {
        const request = native as ClaudeRequest;
        return service
          .respond(
            session,
            request.options.requestId,
            claude.answer(request, reply) ?? {
              behavior: 'deny',
              message: 'The user declined.',
            },
          )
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
    status: service.about().pipe(
      Effect.map((about): Status => {
        const { account } = about;
        const signedIn =
          account.provider !== 'firstParty' ||
          account.email !== null ||
          account.apiKey !== null;
        return {
          installed: true,
          ...(about.version === null ? {} : { version: about.version }),
          signedIn,
          ...(account.email === null ? {} : { account: account.email }),
          ...(account.plan === null ? {} : { plan: account.plan }),
          models: about.models.map((model) => ({
            id: model.id,
            name: model.name,
            efforts: model.efforts,
            speeds: model.fastMode ? [FAST] : [],
            default: model.id === 'default',
          })),
        };
      }),
      Effect.catch((error) =>
        missing(error)
          ? Effect.succeed<Status>({ installed: false })
          : Effect.fail(failed(error)),
      ),
    ),
  };
};
