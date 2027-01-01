import { Duration, Effect, Equal, Exit, Hash, Scope, Stream } from 'effect';
import { FetchHttpClient } from 'effect/http';
import {
  OpenCodeError,
  type Answer,
  type Event as OpenCodeEvent,
  type ForkOptions,
  type McpInput,
  type NotLive as OpenCodeNotLive,
  type OpenCodeService,
  type Out,
  type PermissionAsked,
  type Prepare,
  type Prompt,
  type Request as OpenCodeRequest,
  type SessionID,
  type SessionOptions,
} from '../../harness/opencode/contract/index.ts';
import { opencode } from '../../projection/index.ts';
import {
  Failed,
  NoSession,
  type McpServer,
  type Policy,
  type AgentError,
  type StartInput,
  type Status,
} from '../contract/index.ts';
import { effortsOf } from './status.ts';
import { Step, type Adapter, type Piece, type Steps } from './adapter.ts';
import { makeTranslation } from './translate.ts';

interface Rule {
  readonly action: string;
  readonly resource: string;
  readonly effect: 'allow' | 'deny' | 'ask';
}

interface Prepared {
  readonly session: SessionOptions;
  readonly instructions: string | undefined;
}

const GLOBAL = 'global';

const INSTRUCTIONS = 'kestack.instructions';

const BUILD = 'build' as NonNullable<SessionOptions['agent']>;

const LOADING = 20;

const LEVELS: Readonly<Record<Policy['level'], ReadonlyArray<Rule>>> = {
  ask: [
    { action: 'shell', resource: '*', effect: 'ask' },
    { action: 'edit', resource: '*', effect: 'ask' },
    { action: 'external_directory', resource: '*', effect: 'ask' },
  ],
  edits: [
    { action: 'shell', resource: '*', effect: 'ask' },
    { action: 'external_directory', resource: '*', effect: 'ask' },
    { action: 'edit', resource: '*', effect: 'allow' },
  ],
  auto: [
    { action: 'shell', resource: '*', effect: 'ask' },
    { action: 'external_directory', resource: '*', effect: 'ask' },
    { action: 'edit', resource: '*', effect: 'allow' },
  ],
  full: [{ action: '*', resource: '*', effect: 'allow' }],
};

const PLAN: ReadonlyArray<Rule> = [
  { action: 'external_directory', resource: '*', effect: 'ask' },
  { action: 'shell', resource: '*', effect: 'ask' },
];

const DELTAS: ReadonlySet<string> = new Set([
  'session.text.delta',
  'session.reasoning.delta',
  'session.tool.input.delta',
  'session.compaction.delta',
]);

const PAGE = 100;

const refuse = (message: string) => new Failed({ message });

const failed = (error: OpenCodeError) =>
  new Failed({ message: error.message, cause: error });

const notLive =
  (session: string) =>
  (error: OpenCodeNotLive | OpenCodeError): NoSession | Failed =>
    error._tag === 'NotLive' ? new NoSession({ session }) : failed(error);

const namesOf = (listed: unknown, key: string): ReadonlySet<string> => {
  const data =
    typeof listed === 'object' && listed !== null && 'data' in listed
      ? listed.data
      : undefined;
  return new Set(
    Array.isArray(data)
      ? data.flatMap((one: unknown) => {
          const name =
            typeof one === 'object' && one !== null
              ? (one as Record<string, unknown>)[key]
              : undefined;
          return typeof name === 'string' ? [name] : [];
        })
      : [],
  );
};

const loaded = (
  list: Effect.Effect<unknown, OpenCodeError>,
  key: string,
  wanted: ReadonlyArray<string>,
  tries = LOADING,
): Effect.Effect<ReadonlyArray<string>, Failed> =>
  list.pipe(
    Effect.mapError(failed),
    Effect.flatMap((listed) => {
      const known = namesOf(listed, key);
      const absent = wanted.filter((name) => !known.has(name));
      return absent.length === 0 || tries <= 1
        ? Effect.succeed(absent)
        : Effect.sleep('250 millis').pipe(
            Effect.andThen(loaded(list, key, wanted, tries - 1)),
          );
    }),
  );

const serverOf = (server: McpServer): McpInput['server'] =>
  'url' in server
    ? {
        type: 'remote',
        url: server.url,
        ...(server.headers === undefined ? {} : { headers: server.headers }),
        ...(server.callTimeout === undefined
          ? {}
          : { timeout: { execution: Duration.toMillis(server.callTimeout) } }),
      }
    : {
        type: 'local',
        command: [server.command, ...(server.args ?? [])],
        ...(server.env === undefined ? {} : { environment: server.env }),
      };

type Servers = NonNullable<NonNullable<StartInput['setup']>['mcp']>;

interface Held {
  readonly scope: Scope.Closeable;
  readonly names: Set<string>;
}

const SERVED = 'mcp-';

const servedAs = (name: string, server: McpServer): string => {
  const hash = (Hash.string(JSON.stringify([name, server])) >>> 0)
    .toString(16)
    .padStart(8, '0');
  return `${SERVED}${hash}-${name.replaceAll('_', '-')}`;
};

const serversOnly = (servers: Servers | undefined): ReadonlyArray<Rule> => [
  { action: `${SERVED}*`, resource: '*', effect: 'deny' },
  ...Object.entries(servers ?? {}).map(([name, server]) => ({
    action: `${servedAs(name, server)}_*`,
    resource: '*',
    effect: 'allow' as const,
  })),
];

const makeServers = (service: OpenCodeService) => {
  const held = new Map<string, Held>();

  const add = (servers: Servers, directory: string) =>
    Effect.forEach(
      Object.entries(servers),
      ([name, server]) =>
        service
          .addMcp({
            directory,
            name: servedAs(name, server),
            server: serverOf(server),
          })
          .pipe(Effect.mapError(failed)),
      { discard: true },
    );

  const keep = (session: string, servers: Servers, directory: string) =>
    Effect.gen(function* () {
      const now = held.get(session) ?? {
        scope: yield* Scope.make(),
        names: new Set(),
      };
      held.set(session, now);
      const fresh = Object.fromEntries(
        Object.entries(servers).filter(
          ([name, server]) => !now.names.has(servedAs(name, server)),
        ),
      );
      yield* Scope.provide(add(fresh, directory), now.scope);
      for (const [name, server] of Object.entries(fresh))
        now.names.add(servedAs(name, server));
    });

  const release = (session: string) =>
    Effect.suspend(() => {
      const now = held.get(session);
      held.delete(session);
      return now === undefined
        ? Effect.void
        : Scope.close(now.scope, Exit.void);
    });

  const given = (
    { setup }: StartInput<'opencode'>,
    folder: Effect.Effect<string, Failed>,
    run: Stream.Stream<Out, OpenCodeError | AgentError>,
  ): Stream.Stream<Out, OpenCodeError | AgentError> => {
    const servers = setup?.mcp ?? {};
    if (Object.keys(servers).length === 0) return run;
    return Stream.unwrap(
      Effect.gen(function* () {
        const directory = yield* folder;
        yield* add(servers, directory);
        return run.pipe(
          Stream.tap((out) =>
            out._tag === 'Started'
              ? keep(out.session, servers, directory)
              : Effect.void,
          ),
        );
      }),
    );
  };

  return { given, release };
};

const folderOf = (service: OpenCodeService, session: string) =>
  service.session({ sessionID: session as SessionID }).pipe(
    Effect.map((info): string => info.location.directory),
    Effect.mapError(failed),
  );

interface ModelRef {
  readonly providerID: string;
  readonly id: string;
  readonly variant?: string | undefined;
}

const defaultModel = (service: OpenCodeService, directory: string) =>
  service.defaultModel({ location: { directory } }).pipe(
    Effect.map(({ data }): ModelRef | undefined =>
      data === undefined
        ? undefined
        : { providerID: data.providerID, id: data.id },
    ),
    Effect.mapError(failed),
  );

const modelOf = (
  service: OpenCodeService,
  { cwd, model }: StartInput<'opencode'>,
  fresh: boolean,
): Effect.Effect<ModelRef | undefined, Failed> =>
  Effect.gen(function* () {
    const { id, effort } = model ?? {};
    if (id === undefined && effort === undefined && fresh) return undefined;
    const slash = id?.indexOf('/') ?? 0;
    if (id !== undefined && slash <= 0)
      return yield* refuse(`OpenCode names a model provider/model, not ${id}`);
    const chosen =
      id === undefined
        ? yield* defaultModel(service, cwd)
        : { providerID: id.slice(0, slash), id: id.slice(slash + 1) };
    if (chosen === undefined || effort === undefined) return chosen;
    return { ...chosen, variant: effort };
  });

const rulesOf = ({ level, plan }: Policy): ReadonlyArray<Rule> => {
  if (plan !== true) return LEVELS[level];
  return level === 'full' ? [] : PLAN;
};

const prepare = (
  service: OpenCodeService,
  input: StartInput<'opencode'>,
  fresh: boolean,
): Effect.Effect<Prepared, Failed> =>
  Effect.gen(function* () {
    const setup = input.setup ?? {};
    const none = setup.defaults === 'none';
    if (none && !service.clean)
      return yield* refuse(
        "OpenCode leaves out the user's settings and MCP servers only for its whole host: make it with makeOpenCode({ defaults: 'none' })",
      );
    const location = { directory: input.cwd };
    const skills = (setup.skills ?? []).flatMap(service.skillNames);
    if (skills.length > 0) {
      const absent = yield* loaded(service.skills({ location }), 'id', skills);
      if (absent.length > 0)
        return yield* refuse(
          `OpenCode adds skills only in its host config: ${absent.join(', ')} not found`,
        );
    }
    const rules: ReadonlyArray<Rule> = [
      ...rulesOf(input.policy ?? { level: 'ask' }),
      ...serversOnly(setup.mcp),
      ...(none
        ? [
            { action: 'skill', resource: '*', effect: 'deny' as const },
            ...skills.map((resource) => ({
              action: 'skill',
              resource,
              effect: 'allow' as const,
            })),
          ]
        : []),
    ];
    const native = (input.native ?? {}) as SessionOptions;
    const permissions = [...rules, ...(native.permissions ?? [])];
    const model = yield* modelOf(service, input, fresh);
    return {
      session: {
        location,
        ...(input.policy?.plan === true ? { agent: 'plan' } : {}),
        ...(model === undefined ? {} : { model }),
        ...native,
        permissions,
      } as SessionOptions,
      instructions: setup.instructions,
    };
  });

const promptOf = (input: StartInput<'opencode'>): Prompt =>
  input.images === undefined || input.images.length === 0
    ? { text: input.prompt }
    : {
        text: input.prompt,
        files: input.images.map((image) => ({
          uri: `data:${image.mediaType};base64,${image.data}`,
        })),
      };

const isDelta = (record: OpenCodeEvent): boolean => DELTAS.has(record.type);

const field = (value: unknown, key: string): string | undefined => {
  const found =
    typeof value === 'object' && value !== null
      ? (value as Record<string, unknown>)[key]
      : undefined;
  return typeof found === 'string' ? found : undefined;
};

const sessionOf = (record: OpenCodeEvent): string | undefined => {
  if (record.type === 'form.created') return record.data.form.sessionID;
  if (record.type === 'experimental.job.updated')
    return record.data.info.sessionID;
  return field(record.data, 'sessionID');
};

const settledBy = (record: OpenCodeEvent): string | undefined => {
  if (record.type === 'permission.replied') return record.data.requestID;
  return record.type === 'form.replied' || record.type === 'form.cancelled'
    ? record.data.id
    : undefined;
};

const idOf = (request: OpenCodeRequest): string =>
  request.type === 'permission.asked' ? request.data.id : request.data.form.id;

const translator = (session: string) => {
  let at: string | undefined;

  const agentOf = (record: OpenCodeEvent): string | null => {
    const found = sessionOf(record);
    return found === undefined || found === session || found === GLOBAL
      ? null
      : found;
  };

  const pieceOf = (record: OpenCodeEvent): Piece | undefined => {
    const agent = agentOf(record);
    switch (record.type) {
      case 'session.text.delta':
      case 'session.text.ended':
        return {
          block: `${record.data.assistantMessageID}:${record.data.ordinal}`,
          channel: 'text',
          agent,
          text: 'delta' in record.data ? record.data.delta : record.data.text,
        };
      case 'session.reasoning.delta':
      case 'session.reasoning.ended':
        return {
          block: `${record.data.assistantMessageID}:reasoning:${record.data.ordinal}`,
          channel: 'reasoning',
          agent,
          text: 'delta' in record.data ? record.data.delta : record.data.text,
        };
      default:
        return undefined;
    }
  };

  const recordOf = (record: OpenCodeEvent): Step => {
    const agent = agentOf(record);
    const piece = pieceOf(record);
    if (isDelta(record))
      return Step.Record({
        record,
        agent,
        transient: true,
        ...(piece === undefined ? {} : { delta: piece }),
      });
    if (agent === null) at = field(record.data, 'assistantMessageID') ?? at;
    const settles = settledBy(record);
    return Step.Record({
      record,
      agent,
      ...(piece === undefined ? {} : { whole: [piece] }),
      ...(settles === undefined ? {} : { settles }),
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
          id: idOf(out.request),
          agent: agentOf(out.request),
          native: out.request,
        });
      case 'Steered':
        return Step.Steered({ native: { payload: out.message.payload } });
      case 'Ended': {
        const { status, error } = out;
        const ended = Step.Ended({
          status,
          ...(at === undefined ? {} : { at }),
          ...(error === undefined ? {} : { error }),
        });
        at = undefined;
        return ended;
      }
    }
  };
};

const asAgentError = (error: OpenCodeError | AgentError): AgentError =>
  error._tag === 'OpenCodeError' ? failed(error) : error;

const withInstructions = (
  service: OpenCodeService,
  session: SessionID,
  instructions: string | undefined,
): Effect.Effect<void, OpenCodeError> =>
  instructions === undefined
    ? Effect.void
    : service.client.pipe(
        Effect.flatMap((client) =>
          client.experimental.session.instructions.entry.put({
            sessionID: session,
            key: INSTRUCTIONS,
            value: instructions,
          }),
        ),
        Effect.mapError((cause) =>
          cause instanceof OpenCodeError
            ? cause
            : new OpenCodeError({
                message: `OpenCode did not take the instructions: ${String(cause)}`,
                cause,
              }),
        ),
      );

const created = (
  service: OpenCodeService,
  prepared: Prepared,
  prompt: Prompt,
): Stream.Stream<Out, OpenCodeError | Failed> => {
  const instructions = prepared.instructions;
  if (instructions === undefined)
    return service.run({ options: prepared.session, prompt });
  return Stream.unwrap(
    Effect.gen(function* () {
      const client = yield* service.client;
      const info = yield* client.session
        .create(prepared.session)
        .pipe(
          Effect.mapError(
            (cause) => new Failed({ message: String(cause), cause }),
          ),
        );
      yield* withInstructions(service, info.id, instructions);
      return service.send({ session: info.id, prompt });
    }),
  );
};

const hasRules = (
  now: ReadonlyArray<Rule>,
  wanted: ReadonlyArray<Rule>,
): boolean =>
  wanted.length === 0
    ? now.length === 0
    : Equal.equals(now.slice(0, wanted.length), wanted);

const isModel = (
  now: ModelRef | undefined,
  { providerID, id, variant = 'default' }: ModelRef,
): boolean =>
  now?.providerID === providerID &&
  now.id === id &&
  (now.variant ?? 'default') === variant;

const applied =
  (
    service: OpenCodeService,
    { session: wanted, instructions }: Prepared,
  ): Prepare =>
  (sessionID) =>
    Effect.gen(function* () {
      const now = yield* service.session({ sessionID });
      const { permissions, model } = wanted;
      if (
        permissions !== undefined &&
        !hasRules(now.permissions ?? [], permissions)
      )
        yield* service.update({ sessionID, permissions });
      if (model !== undefined && !isModel(now.model, model))
        yield* service.switchModel({ sessionID, model });
      const agent = wanted.agent ?? (now.agent === 'plan' ? BUILD : undefined);
      if (agent !== undefined && agent !== now.agent)
        yield* service.switchAgent({ sessionID, agent });
      yield* withInstructions(service, sessionID, instructions);
    });

const prepareOf = (
  service: OpenCodeService,
  input: StartInput<'opencode'>,
): Effect.Effect<Prepare, Failed> =>
  Effect.map(prepare(service, input, false), (prepared) =>
    applied(service, prepared),
  );

const messageAfter = (
  service: OpenCodeService,
  sessionID: SessionID,
  at: string,
): Effect.Effect<ForkOptions['before'], Failed> =>
  Effect.gen(function* () {
    let after: ForkOptions['before'];
    let cursor: string | undefined;
    do {
      const page = yield* service
        .messages({
          sessionID,
          limit: PAGE,
          ...(cursor === undefined ? { order: 'desc' } : { cursor }),
        })
        .pipe(Effect.mapError(failed));
      for (const message of page.data) {
        if (message.id === at) return after;
        after = message.id;
      }
      cursor = page.data.length === 0 ? undefined : page.cursor.next;
    } while (cursor !== undefined);
    return yield* refuse(`OpenCode has no reply ${at} in this session`);
  });

const rulesFor = (asked: PermissionAsked['data']): ReadonlyArray<Rule> => {
  const save = asked.save ?? [];
  return (save.length === 0 ? asked.resources : save).map((resource) => ({
    action: asked.action,
    resource,
    effect: 'allow' as const,
  }));
};

const allowForSession = (
  service: OpenCodeService,
  session: SessionID,
  asked: PermissionAsked['data'],
) =>
  Effect.gen(function* () {
    yield* service.respond(session, asked.id, { decision: 'once' });
    for (const sessionID of new Set([session, asked.sessionID])) {
      const info = yield* service.session({ sessionID });
      const existing: ReadonlyArray<Rule> = info.permissions ?? [];
      yield* service.update({
        sessionID,
        permissions: [...existing, ...rulesFor(asked)],
      });
    }
  });

const cancelForm = (
  service: OpenCodeService,
  form: Extract<OpenCodeRequest, { readonly type: 'form.created' }>,
): Effect.Effect<void, Failed> =>
  Effect.gen(function* () {
    const client = yield* service.client.pipe(Effect.mapError(failed));
    const { sessionID, id: formID } = form.data.form;
    const directory = form.location?.directory;
    const cancel = client.session.form.cancel({ sessionID, formID });
    yield* (
      sessionID === GLOBAL && directory !== undefined
        ? cancel.pipe(
            Effect.provideService(FetchHttpClient.RequestInit, {
              headers: {
                'x-opencode-directory': encodeURIComponent(directory),
              },
            }),
          )
        : cancel
    ).pipe(
      Effect.mapError((cause) => new Failed({ message: String(cause), cause })),
    );
  });

const statusOf = (service: OpenCodeService): Effect.Effect<Status, Failed> =>
  Effect.gen(function* () {
    const location = { directory: process.cwd() };
    const info = yield* service.info();
    const integrations = yield* service.integrations({ location });
    const models = yield* service.models({ location });
    const chosen = yield* service.defaultModel({ location });
    const connected = integrations.data.flatMap((integration) =>
      integration.connections
        .filter((connection) => connection.status === undefined)
        .map((connection) =>
          connection.type === 'credential' ? connection.label : connection.name,
        ),
    );
    const account = connected[0];
    return {
      installed: true,
      version: info.version,
      signedIn: connected.length > 0,
      ...(account === undefined ? {} : { account }),
      models: models.data
        .filter((model) => model.enabled)
        .map((model) => {
          const id = `${model.providerID}/${model.id}`;
          return {
            id,
            name: model.name,
            efforts: effortsOf(model.variants.map((variant) => variant.id)),
            speeds: [],
            default:
              chosen.data !== undefined &&
              `${chosen.data.providerID}/${chosen.data.id}` === id,
          };
        }),
    } satisfies Status;
  }).pipe(Effect.mapError(failed));

export const opencodeAdapter = (
  service: OpenCodeService,
): Adapter<'opencode'> => {
  const { steps, listen } = makeTranslation(translator, asAgentError);
  const servers = makeServers(service);
  let version: string | undefined;

  const versioned = (
    outs: Stream.Stream<Out, OpenCodeError | AgentError>,
  ): Steps =>
    Stream.unwrap(
      Effect.gen(function* () {
        version ??= yield* service.info().pipe(
          Effect.map((info) => info.version),
          Effect.orElseSucceed(() => undefined),
        );
        const known = version;
        return steps(outs).pipe(
          Stream.map((step) =>
            step._tag === 'Started' && known !== undefined
              ? Step.Started({ ...step, version: known })
              : step,
          ),
        );
      }),
    );

  return {
    harness: 'opencode',
    status: statusOf(service),
    start: (input) =>
      versioned(
        servers.given(
          input,
          Effect.succeed(input.cwd),
          Stream.unwrap(
            Effect.map(prepare(service, input, true), (prepared) =>
              created(service, prepared, promptOf(input)),
            ),
          ),
        ),
      ),
    send: (input) => {
      const sent = Stream.unwrap(
        Effect.map(prepareOf(service, input), (prepare) =>
          service.send({
            session: input.session as SessionID,
            prompt: promptOf(input),
            prepare,
            ...(input.mode === undefined ? {} : { mode: input.mode }),
          }),
        ),
      );
      return versioned(
        servers.given(input, folderOf(service, input.session), sent),
      );
    },
    fork: (input) => {
      const session = input.session as SessionID;
      return versioned(
        servers.given(
          input,
          folderOf(service, input.session),
          Stream.unwrap(
            Effect.gen(function* () {
              const prepare = yield* prepareOf(service, input);
              const before =
                input.at === undefined
                  ? undefined
                  : yield* messageAfter(service, session, input.at);
              return service.fork({
                session,
                prompt: promptOf(input),
                prepare,
                ...(before === undefined ? {} : { before }),
              });
            }),
          ),
        ),
      );
    },
    respond: (session, native, reply) =>
      Effect.suspend(() => {
        const id = session as SessionID;
        const request = native as OpenCodeRequest;
        if (
          request.type === 'permission.asked' &&
          reply?.['decision']?.choices[0] === 'always'
        )
          return allowForSession(service, id, request.data).pipe(
            Effect.mapError(notLive(session)),
          );
        const answer: Answer | undefined = opencode.answer(request, reply);
        if (answer === undefined)
          return request.type === 'form.created'
            ? cancelForm(service, request)
            : Effect.void;
        return service
          .respond(id, idOf(request), answer)
          .pipe(Effect.mapError(notLive(session)));
      }),
    cancel: (session) =>
      service
        .cancel(session as SessionID)
        .pipe(Effect.mapError(notLive(session))),
    stopJob: (session, job) =>
      service
        .stopJob(session as SessionID, job)
        .pipe(Effect.mapError(notLive(session))),
    close: (session) =>
      service.close(session as SessionID).pipe(
        Effect.mapError(() => new NoSession({ session })),
        Effect.ensuring(servers.release(session)),
      ),
    listen: listen(
      Effect.map(
        service.listen,
        Stream.tap((own) =>
          own._tag === 'Gone' ? servers.release(own.session) : Effect.void,
        ),
      ),
    ),
  };
};
