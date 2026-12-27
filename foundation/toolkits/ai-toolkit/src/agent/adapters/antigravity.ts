import type {
  ContentBlock,
  McpServer as AcpMcpServer,
  SessionConfigOption,
  SessionNotification,
} from '@agentclientprotocol/sdk/unstable';
import { Effect, Stream } from 'effect';
import type {
  Antigravity,
  AntigravityError,
  ConfigValue,
  Flags,
  NotLive as AntigravityNotLive,
  Out,
  Request as AntigravityRequest,
} from '../../harness/antigravity/contract/index.ts';
import { antigravity } from '../../projection/index.ts';
import {
  Failed,
  NoSession,
  Unsupported,
  type Capabilities,
  type Channel,
  type Effort,
  type McpServer,
  type Policy,
  type RunInput,
  type Status,
} from '../contract/index.ts';
import { Step, type Adapter, type Piece } from './adapter.ts';
import { requestOf } from './request.ts';
import { effortsOf } from './status.ts';

type AntigravityService = Antigravity['Service'];

interface AntigravityNative {
  readonly config?: ReadonlyArray<ConfigValue>;
  readonly flags?: Flags;
}

const capabilities: Capabilities = {
  steer: true,
  fork: false,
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

const mcpServersOf = (input: RunInput<'antigravity'>): Array<AcpMcpServer> =>
  Object.entries(input.setup?.mcp ?? {}).map(([name, server]) =>
    mcpOf(name, server),
  );

const select = (configId: string, value: string): ConfigValue => ({
  configId,
  value,
});

const policyOf = (policy: Policy | undefined): ReadonlyArray<ConfigValue> => {
  if (policy === undefined) return [];
  return [select('mode', policy.plan === true ? 'plan' : MODES[policy.level])];
};

const configOf = (input: RunInput<'antigravity'>): Array<ConfigValue> => {
  const native = (input.native ?? {}) as AntigravityNative;
  return [
    ...(input.model?.id === undefined ? [] : [select('model', input.model.id)]),
    ...(input.model?.effort === undefined
      ? []
      : [select('thought_level', EFFORTS[input.model.effort])]),
    ...policyOf(input.policy),
    ...(native.config ?? []),
  ];
};

const flagsOf = (input: RunInput<'antigravity'>): Flags | undefined => {
  const native = (input.native ?? {}) as AntigravityNative;
  const full = input.policy?.level === 'full' && input.policy.plan !== true;
  if (input.policy === undefined && native.flags === undefined)
    return undefined;
  return {
    ...(full ? { dangerouslySkipPermissions: true } : {}),
    ...native.flags,
  };
};

const promptOf = (input: RunInput<'antigravity'>): Array<ContentBlock> => [
  { type: 'text', text: input.prompt },
  ...(input.images ?? []).map((image): ContentBlock => ({
    type: 'image',
    mimeType: image.mediaType,
    data: image.data,
  })),
];

const runOf = (input: RunInput<'antigravity'>) => {
  const flags = flagsOf(input);
  return {
    prompt: promptOf(input),
    config: configOf(input),
    ...(flags === undefined ? {} : { flags }),
  };
};

interface Open {
  readonly key: string;
  readonly block: string;
}

const translator = (run: number) => {
  let session: string | undefined;
  let count = 0;
  const open = new Map<string | null, Open>();

  const deltaOf = (record: SessionNotification): Piece | undefined => {
    const update = record.update;
    const agent = record.sessionId === session ? null : record.sessionId;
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
      found?.key === key ? found.block : `${run}:${(count += 1).toString()}`;
    open.set(agent, { key, block });
    return { block, channel, agent, text: update.content.text };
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
      case 'Record': {
        const delta = deltaOf(out.record);
        return Step.Record({
          record: out.record,
          transient: delta !== undefined,
          whole: [],
          ...(delta === undefined ? {} : { delta }),
        });
      }
      case 'Requested':
        open.clear();
        return Step.Requested({
          request: requestOf(
            antigravity.question(out.request),
            String(out.request.id),
            out.request,
          ),
        });
      case 'Steered':
        open.clear();
        return Step.Steered({ message: out.message });
      case 'Ended':
        return Step.Ended({
          status: out.status,
          ...(out.error === undefined ? {} : { error: out.error.message }),
          native: {
            status: out.status,
            ...(out.result === undefined ? {} : { result: out.result }),
            ...(out.error === undefined ? {} : { error: out.error.message }),
          },
        });
    }
  };
};

const failed = (error: AntigravityError) =>
  new Failed({ message: error.message, cause: error });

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
  if (typeof meta !== 'object' || meta === null) return undefined;
  const antigravity = (meta as Record<string, unknown>)['antigravity'];
  if (typeof antigravity !== 'object' || antigravity === null) return undefined;
  const tier = (antigravity as Record<string, unknown>)['tier'];
  if (typeof tier !== 'object' || tier === null) return undefined;
  const name = (tier as Record<string, unknown>)['name'];
  return typeof name === 'string' ? name : undefined;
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
  let runs = 0;

  const steps = (outs: Stream.Stream<Out, AntigravityError>) =>
    Stream.suspend(() => {
      runs += 1;
      const step = translator(runs);
      return outs.pipe(Stream.map(step), Stream.mapError(failed));
    });

  return {
    harness: 'antigravity',
    capabilities,
    run: (input) =>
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
        service.send({
          ...runOf(input),
          session: {
            sessionId: input.session,
            cwd: input.cwd,
            ...(input.setup?.mcp === undefined
              ? {}
              : { mcpServers: mcpServersOf(input) }),
          },
          ...(input.mode === undefined ? {} : { mode: input.mode }),
        }),
      ),
    fork: () => Stream.fail(new Unsupported({ feature: 'fork' })),
    respond: (session, request, reply) =>
      Effect.suspend(() => {
        const native = request.native as AntigravityRequest;
        return service
          .respond(
            session,
            native.id,
            antigravity.answer(native, reply) ?? {
              outcome: { outcome: 'cancelled' },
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
        const version = about.initialize.agentInfo?.version;
        const options = about.session?.configOptions ?? [];
        const efforts = effortsOf(valuesOf(options, 'thought_level'));
        const current = options.find((one) => one.id === 'model');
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
            default:
              current?.type === 'select' &&
              current.currentValue === choice.value,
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
