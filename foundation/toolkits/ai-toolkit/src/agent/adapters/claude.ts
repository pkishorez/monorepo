import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import type {
  McpServerConfig,
  Options,
  PermissionMode,
  SDKMessage,
} from '@anthropic-ai/claude-agent-sdk';
import { Effect, Stream } from 'effect';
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
  type RunInput,
  type Setup,
  type Status,
} from '../contract/index.ts';
import { Step, type Adapter, type Piece } from './adapter.ts';
import { requestOf } from './request.ts';

const capabilities: Capabilities = {
  steer: true,
  fork: true,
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
      }
    : {
        type: 'stdio',
        command: server.command,
        ...(server.args === undefined ? {} : { args: [...server.args] }),
        ...(server.env === undefined ? {} : { env: { ...server.env } }),
      };

const skillNames = (root: string): ReadonlyArray<string> => {
  try {
    return readdirSync(join(root, 'skills'), { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name);
  } catch {
    return [];
  }
};

const setupOf = (setup: Setup | undefined): ClaudeOptions => {
  if (setup === undefined) return {};
  const clean = setup.defaults === 'none';
  const roots = setup.skills ?? [];
  return {
    ...(clean ? { settingSources: [], strictMcpConfig: true } : {}),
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

const policyOf = (policy: Policy | undefined): ClaudeOptions => {
  if (policy === undefined) return {};
  if (policy.plan === true) return { permissionMode: 'plan' };
  return {
    permissionMode: MODES[policy.level],
    ...(policy.level === 'full'
      ? { allowDangerouslySkipPermissions: true }
      : {}),
  };
};

const optionsOf = (input: RunInput<'claude'>): ClaudeOptions => {
  const native = (input.native ?? {}) as ClaudeOptions;
  const setup = setupOf(input.setup);
  return {
    ...setup,
    ...policyOf(input.policy),
    ...(input.model?.id === undefined ? {} : { model: input.model.id }),
    ...(input.model?.effort === undefined
      ? {}
      : { effort: input.model.effort }),
    includePartialMessages: true,
    ...native,
    ...(setup.mcpServers === undefined || native.mcpServers === undefined
      ? {}
      : { mcpServers: { ...setup.mcpServers, ...native.mcpServers } }),
    ...(setup.plugins === undefined || native.plugins === undefined
      ? {}
      : { plugins: [...setup.plugins, ...native.plugins] }),
  } satisfies Partial<Options>;
};

const promptOf = (input: RunInput<'claude'>): Prompt =>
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

  return (out: Out): Step => {
    switch (out._tag) {
      case 'Started':
        return Step.Started({
          session: out.session,
          ...(out.joined === true ? { joined: true } : {}),
        });
      case 'Queued':
        return Step.Queued({ position: out.position });
      case 'Record': {
        const record = out.record;
        if (record.type === 'stream_event') {
          const delta = deltaOf(record);
          return Step.Record({
            record,
            transient: true,
            whole: [],
            ...(delta === undefined ? {} : { delta }),
          });
        }
        return Step.Record({
          record,
          transient: false,
          whole: record.type === 'assistant' ? wholeOf(record) : [],
        });
      }
      case 'Requested':
        return Step.Requested({
          request: requestOf(
            claude.question(out.request),
            out.request.options.requestId,
            out.request,
          ),
        });
      case 'Steered':
        return Step.Steered({ message: out.message });
      case 'Ended':
        return Step.Ended({
          status: out.status,
          ...(out.at === undefined ? {} : { at: out.at }),
          ...(out.error === undefined ? {} : { error: out.error }),
          native: {
            status: out.status,
            ...(out.at === undefined ? {} : { at: out.at }),
            ...(out.result === undefined ? {} : { result: out.result }),
            ...(out.error === undefined ? {} : { error: out.error }),
          },
        });
    }
  };
};

const failed = (error: ClaudeError) =>
  new Failed({ message: error.message, cause: error });

const steps = (outs: Stream.Stream<Out, ClaudeError>) =>
  Stream.suspend(() => {
    const step = translator();
    return outs.pipe(Stream.map(step), Stream.mapError(failed));
  });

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

export const claudeAdapter = (service: ClaudeService): Adapter<'claude'> => ({
  harness: 'claude',
  capabilities,
  run: (input) =>
    steps(
      service.run({
        cwd: input.cwd,
        prompt: promptOf(input),
        options: optionsOf(input),
      }),
    ),
  send: (input) =>
    steps(
      service.send({
        session: input.session,
        cwd: input.cwd,
        prompt: promptOf(input),
        options: optionsOf(input),
        ...(input.mode === undefined ? {} : { mode: input.mode }),
      }),
    ),
  fork: (input) =>
    steps(
      service.fork({
        session: input.session,
        cwd: input.cwd,
        prompt: promptOf(input),
        options: optionsOf(input),
        ...(input.at === undefined ? {} : { at: input.at }),
      }),
    ),
  respond: (session, request, reply) =>
    Effect.suspend(() => {
      const native = request.native as ClaudeRequest;
      return service
        .respond(
          session,
          request.id,
          claude.answer(native, reply) ?? {
            behavior: 'deny',
            message: 'The user declined.',
          },
        )
        .pipe(Effect.mapError(notLive(session)));
    }),
  cancel: (session) =>
    service
      .cancel(session)
      .pipe(Effect.mapError(() => new NoSession({ session }))),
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
});
