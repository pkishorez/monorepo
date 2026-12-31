import type {
  ContentBlock,
  McpServer as AcpMcpServer,
  SessionConfigOption,
  SessionNotification,
} from '@agentclientprotocol/sdk/unstable';
import { Effect, Stream } from 'effect';
import type {
  About,
  Antigravity,
  AntigravityError,
  ConfigValue,
  Flags,
  NotLive as AntigravityNotLive,
  Out,
  Request as AntigravityRequest,
} from '../../harness/antigravity/contract/index.ts';
import { antigravity, type Channel } from '../../projection/index.ts';
import {
  Failed,
  NoSession,
  Unsupported,
  type Capabilities,
  type Effort,
  type McpServer,
  type Mode,
  type Policy,
  type AgentError,
  type StartInput,
  type Status,
} from '../contract/index.ts';
import { Step, type Adapter, type Piece } from './adapter.ts';
import { effortsOf } from './status.ts';
import { makeTranslation } from './translate.ts';

type AntigravityService = Antigravity['Service'];

interface AntigravityNative {
  readonly config?: ReadonlyArray<ConfigValue>;
  readonly flags?: Flags;
}

const capabilities: Capabilities = {
  steer: true,
  fork: 'last',
  jobs: false,
  always: false,
  elicitation: false,
  plan: true,
  levels: ['ask', 'edits', 'auto', 'full'],
  clean: { settings: false, skills: false, mcp: false },
};

const MODES: Readonly<Record<Policy['level'], string>> = {
  ask: 'default',
  edits: 'accept-edits',
  auto: 'auto',
  full: 'auto',
};

const EFFORTS: Readonly<Record<Effort, string>> = {
  low: 'low',
  medium: 'medium',
  high: 'high',
  xhigh: 'xhigh',
  max: 'xhigh',
};

const QUIET: ReadonlySet<string> = new Set([
  'usage_update',
  'session_info_update',
  'available_commands_update',
  'config_option_update',
  'current_mode_update',
]);

const pairs = (
  record: Readonly<Record<string, string>> | undefined,
): Array<{ name: string; value: string }> =>
  Object.entries(record ?? {}).map(([name, value]) => ({ name, value }));

const mcpOf = (name: string, server: McpServer): AcpMcpServer =>
  'url' in server
    ? { type: 'http', name, url: server.url, headers: pairs(server.headers) }
    : {
        name,
        command: server.command,
        args: [...(server.args ?? [])],
        env: pairs(server.env),
      };

const mcpServersOf = (input: StartInput<'antigravity'>): Array<AcpMcpServer> =>
  Object.entries(input.setup?.mcp ?? {}).map(([name, server]) =>
    mcpOf(name, server),
  );

const select = (configId: string, value: string): ConfigValue => ({
  configId,
  value,
});

interface Defaults {
  readonly model?: string;
  readonly thought_level?: string;
}

const configOf = (
  input: StartInput<'antigravity'>,
  defaults: Defaults,
): Array<ConfigValue> => {
  const native = (input.native ?? {}) as AntigravityNative;
  const { level, plan }: Policy = input.policy ?? { level: 'ask' };
  const effort = input.model?.effort;
  const model = input.model?.id ?? defaults.model;
  const thought =
    effort === undefined ? defaults.thought_level : EFFORTS[effort];
  return [
    ...(model === undefined ? [] : [select('model', model)]),
    ...(thought === undefined ? [] : [select('thought_level', thought)]),
    select('mode', plan === true ? 'plan' : MODES[level]),
    ...(native.config ?? []),
  ];
};

const flagsOf = (input: StartInput<'antigravity'>): Flags => {
  const native = (input.native ?? {}) as AntigravityNative;
  const full = input.policy?.level === 'full' && input.policy.plan !== true;
  return {
    ...(full ? { dangerouslySkipPermissions: true } : {}),
    ...native.flags,
  };
};

const promptOf = (input: StartInput<'antigravity'>): Array<ContentBlock> => [
  { type: 'text', text: input.prompt },
  ...(input.images ?? []).map((image): ContentBlock => ({
    type: 'image',
    mimeType: image.mediaType,
    data: image.data,
  })),
];

const runOf = (input: StartInput<'antigravity'>, defaults: Defaults = {}) => ({
  prompt: promptOf(input),
  config: configOf(input, defaults),
  flags: flagsOf(input),
});

const field = (value: unknown, key: string): unknown =>
  typeof value === 'object' && value !== null
    ? (value as Record<string, unknown>)[key]
    : undefined;

interface Open {
  readonly key: string;
  readonly block: string;
}

const translator = (session: string) => {
  const prefix = crypto.randomUUID();
  let count = 0;
  const open = new Map<string | null, Open>();

  const agentOf = (params: unknown): string | null => {
    const asked = field(params, 'sessionId');
    return typeof asked === 'string' && asked !== session ? asked : null;
  };

  const deltaOf = (record: SessionNotification): Piece | undefined => {
    const update = record.update;
    const agent = agentOf(record);
    if (
      update.sessionUpdate !== 'agent_message_chunk' &&
      update.sessionUpdate !== 'agent_thought_chunk'
    ) {
      if (!QUIET.has(update.sessionUpdate)) open.delete(agent);
      return undefined;
    }
    if (update.content.type !== 'text') return undefined;
    const channel: Channel =
      update.sessionUpdate === 'agent_message_chunk' ? 'text' : 'reasoning';
    const key = `${channel}:${update.messageId ?? ''}`;
    const found = open.get(agent);
    const block =
      found?.key === key ? found.block : `${prefix}:${(count += 1).toString()}`;
    open.set(agent, { key, block });
    return { block, channel, agent, text: update.content.text };
  };

  return (out: Out): Step => {
    switch (out._tag) {
      case 'Started':
      case 'Queued':
        return out;
      case 'Record': {
        const { record } = out;
        const delta = deltaOf(record);
        return Step.Record({
          record,
          agent: agentOf(record),
          ...(delta === undefined ? {} : { transient: true, delta }),
        });
      }
      case 'Requested':
        open.clear();
        return Step.Requested({
          id: String(out.request.id),
          agent: agentOf(out.request.params),
          native: out.request,
        });
      case 'Steered':
        open.clear();
        return Step.Steered({ native: out.message });
      case 'Ended': {
        const { status, result, error } = out;
        open.clear();
        return Step.Ended({
          status,
          ...(result === undefined ? {} : { native: result }),
          ...(error === undefined ? {} : { error: error.message }),
        });
      }
    }
  };
};

const failed = (error: AntigravityError) =>
  new Failed({ message: error.message, cause: error });

const asAgentError = (error: AntigravityError | AgentError): AgentError =>
  error._tag === 'AntigravityError' ? failed(error) : error;

const notLive =
  (session: string) =>
  (error: AntigravityNotLive | AntigravityError): NoSession | Failed =>
    error._tag === 'NotLive' ? new NoSession({ session }) : failed(error);

interface Choice {
  readonly value: string;
  readonly name: string;
}

const choicesOf = (
  options: ReadonlyArray<SessionConfigOption>,
  id: string,
): ReadonlyArray<Choice> => {
  const option = options.find((one) => one.id === id);
  if (option?.type !== 'select') return [];
  return option.options.flatMap((entry): ReadonlyArray<Choice> =>
    'value' in entry ? [entry] : entry.options,
  );
};

const valuesOf = (options: ReadonlyArray<SessionConfigOption>, id: string) =>
  choicesOf(options, id).map((choice) => choice.value);

const tierOf = (meta: unknown): string | undefined => {
  const name = field(field(field(meta, 'antigravity'), 'tier'), 'name');
  return typeof name === 'string' ? name : undefined;
};

const currentOf = (
  options: ReadonlyArray<SessionConfigOption>,
  id: string,
): string | undefined => {
  const option = options.find((one) => one.id === id);
  return option?.type === 'select' ? option.currentValue : undefined;
};

const defaultsOf = (about: About): Defaults => {
  const options = about.session?.configOptions ?? [];
  const model = currentOf(options, 'model');
  const thought = currentOf(options, 'thought_level');
  return {
    ...(model === undefined ? {} : { model }),
    ...(thought === undefined ? {} : { thought_level: thought }),
  };
};

const missing = (error: AntigravityError): boolean => {
  const cause: unknown = error.cause;
  if (typeof cause !== 'object' || cause === null) return false;
  if (
    'reason' in cause &&
    typeof cause.reason === 'object' &&
    cause.reason !== null &&
    '_tag' in cause.reason &&
    cause.reason._tag === 'NotFound'
  )
    return true;
  return 'code' in cause && cause.code === 'ENOENT';
};

export const antigravityAdapter = (
  service: AntigravityService,
): Adapter<'antigravity'> => {
  const { steps, listen } = makeTranslation(translator, asAgentError);
  let known: Defaults | undefined;

  const defaults = (input: StartInput<'antigravity'> & { mode?: Mode }) =>
    Effect.suspend(() => {
      if (input.mode === 'steer') return Effect.succeed({});
      const { id, effort } = input.model ?? {};
      if (id !== undefined && effort !== undefined) return Effect.succeed({});
      if (known !== undefined) return Effect.succeed(known);
      return Effect.map(service.about(), (about) => {
        known = defaultsOf(about);
        return known;
      });
    });

  return {
    harness: 'antigravity',
    capabilities,
    start: (input) =>
      steps(
        service.run({
          ...runOf(input),
          session: { cwd: input.cwd, mcpServers: mcpServersOf(input) },
          ...(input.setup?.instructions === undefined
            ? {}
            : { systemPrompt: input.setup.instructions }),
        }),
      ),
    send: (input) =>
      steps(
        Stream.unwrap(
          Effect.map(defaults(input), (now) =>
            service.send({
              ...runOf(input, now),
              session: {
                sessionId: input.session,
                cwd: input.cwd,
                mcpServers: mcpServersOf(input),
              },
              ...(input.mode === undefined ? {} : { mode: input.mode }),
            }),
          ),
        ),
      ),
    fork: (input) =>
      input.at !== undefined
        ? Stream.fail(
            new Unsupported({ feature: 'fork from an earlier reply' }),
          )
        : steps(
            Stream.unwrap(
              Effect.map(defaults(input), (now) =>
                service.fork({
                  ...runOf(input, now),
                  session: {
                    sessionId: input.session,
                    cwd: input.cwd,
                    mcpServers: mcpServersOf(input),
                  },
                }),
              ),
            ),
          ),
    respond: (session, native, reply) =>
      Effect.suspend(() => {
        const request = native as AntigravityRequest;
        return service
          .respond(
            session,
            request.id,
            antigravity.answer(request, reply) ?? {
              outcome: { outcome: 'cancelled' },
            },
          )
          .pipe(Effect.mapError(notLive(session)));
      }),
    cancel: (session) =>
      service.cancel(session).pipe(Effect.mapError(notLive(session))),
    stopJob: () => Effect.fail(new Unsupported({ feature: 'stopJob' })),
    close: (session) =>
      service
        .closeSession(session)
        .pipe(Effect.mapError(() => new NoSession({ session }))),
    listen: listen(service.listen),
    status: service.about().pipe(
      Effect.map((about): Status => {
        const version = about.initialize.agentInfo?.version;
        const options = about.session?.configOptions ?? [];
        const efforts = effortsOf(valuesOf(options, 'thought_level'));
        const current = currentOf(options, 'model');
        const tier = tierOf(about.session?._meta);
        return {
          installed: true,
          ...(version === undefined ? {} : { version }),
          signedIn: about.session !== undefined,
          ...(tier === undefined ? {} : { plan: tier }),
          models: choicesOf(options, 'model').map((choice) => ({
            id: choice.value,
            name: choice.name,
            efforts,
            speeds: [],
            default: current === choice.value,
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
