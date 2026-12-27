import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { Effect, Equal, Stream } from 'effect';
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
  type Capabilities,
  type McpServer,
  type Policy,
  type RunInput,
  type Status,
} from '../contract/index.ts';
import { Step, type Adapter, type Piece } from './adapter.ts';
import { requestOf } from './request.ts';
import { effortsOf } from './status.ts';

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

const capabilitiesOf = (clean: boolean): Capabilities => ({
  steer: true,
  fork: true,
  always: true,
  elicitation: true,
  plan: true,
  levels: ['ask', 'edits', 'auto', 'full'],
  clean: { settings: clean, skills: true, mcp: clean },
});

const refuse = (message: string) => new Failed({ message });

const failed = (error: OpenCodeError) =>
  new Failed({ message: error.message, cause: error });

const notLive =
  (session: string) =>
  (error: OpenCodeNotLive | OpenCodeError): NoSession | Failed =>
    error._tag === 'NotLive' ? new NoSession({ session }) : failed(error);

const skillNames = (root: string): ReadonlyArray<string> => {
  try {
    return readdirSync(join(root, 'skills'), { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name);
  } catch {
    return [];
  }
};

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
      }
    : {
        type: 'local',
        command: [server.command, ...(server.args ?? [])],
        ...(server.env === undefined ? {} : { environment: server.env }),
      };

const withServers = <A, E>(
  service: OpenCodeService,
  input: RunInput<'opencode'>,
  folder: Effect.Effect<string, Failed>,
  run: Stream.Stream<A, E>,
): Stream.Stream<A, E | Failed> => {
  const servers = Object.entries(input.setup?.mcp ?? {});
  if (servers.length === 0) return run;
  return Stream.unwrap(
    Effect.gen(function* () {
      const directory = yield* folder;
      for (const [name, server] of servers)
        yield* service
          .addMcp({ directory, name, server: serverOf(server) })
          .pipe(Effect.mapError(failed));
      return run;
    }),
  );
};

const folderOf = (service: OpenCodeService, session: string) =>
  service.session({ sessionID: session as SessionID }).pipe(
    Effect.map((info): string => info.location.directory),
    Effect.mapError(failed),
  );

interface ModelRef {
  readonly model?: {
    readonly providerID: string;
    readonly id: string;
    readonly variant?: string;
  };
}

const modelOf = (
  input: RunInput<'opencode'>,
): Effect.Effect<ModelRef, Failed> => {
  const model = input.model;
  if (model?.id === undefined)
    return model?.effort === undefined
      ? Effect.succeed({})
      : Effect.fail(refuse('OpenCode takes an effort only with a model id'));
  const slash = model.id.indexOf('/');
  if (slash <= 0)
    return Effect.fail(
      refuse(`OpenCode names a model provider/model, not ${model.id}`),
    );
  return Effect.succeed({
    model: {
      providerID: model.id.slice(0, slash),
      id: model.id.slice(slash + 1),
      ...(model.effort === undefined ? {} : { variant: model.effort }),
    },
  });
};

const prepare = (
  service: OpenCodeService,
  clean: boolean,
  input: RunInput<'opencode'>,
): Effect.Effect<Prepared, Failed> =>
  Effect.gen(function* () {
    const setup = input.setup ?? {};
    const none = setup.defaults === 'none';
    if (none && !clean)
      return yield* refuse(
        "OpenCode leaves out the user's settings and MCP servers only for its whole host: make it with makeOpenCode({ defaults: 'none' })",
      );
    const location = { directory: input.cwd };
    const skills = (setup.skills ?? []).flatMap(skillNames);
    if (skills.length > 0) {
      const absent = yield* loaded(service.skills({ location }), 'id', skills);
      if (absent.length > 0)
        return yield* refuse(
          `OpenCode adds skills only in its host config: ${absent.join(', ')} not found`,
        );
    }
    const rules: ReadonlyArray<Rule> = [
      ...(input.policy === undefined ? [] : LEVELS[input.policy.level]),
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
    return {
      session: {
        location,
        ...(input.policy?.plan === true ? { agent: 'plan' } : {}),
        ...(yield* modelOf(input)),
        ...native,
        ...(permissions.length === 0 ? {} : { permissions }),
      } as SessionOptions,
      instructions: setup.instructions,
    };
  });

const promptOf = (input: RunInput<'opencode'>): Prompt =>
  input.images === undefined || input.images.length === 0
    ? { text: input.prompt }
    : {
        text: input.prompt,
        files: input.images.map((image) => ({
          uri: `data:${image.mediaType};base64,${image.data}`,
        })),
      };

const pieceOf = (record: OpenCodeEvent): Piece | undefined => {
  if (record.type === 'session.text.delta')
    return {
      block: `${record.data.assistantMessageID}:${record.data.ordinal}`,
      channel: 'text',
      agent: null,
      text: record.data.delta,
    };
  if (record.type === 'session.reasoning.delta')
    return {
      block: `${record.data.assistantMessageID}:reasoning:${record.data.ordinal}`,
      channel: 'reasoning',
      agent: null,
      text: record.data.delta,
    };
  return undefined;
};

const wholeOf = (record: OpenCodeEvent): ReadonlyArray<Piece> => {
  if (record.type === 'session.text.ended')
    return [
      {
        block: `${record.data.assistantMessageID}:${record.data.ordinal}`,
        channel: 'text',
        agent: null,
        text: record.data.text,
      },
    ];
  if (record.type === 'session.reasoning.ended')
    return [
      {
        block: `${record.data.assistantMessageID}:reasoning:${record.data.ordinal}`,
        channel: 'reasoning',
        agent: null,
        text: record.data.text,
      },
    ];
  return [];
};

const stepOf = (out: Out): Step => {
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
      if (opencode.isDelta(out)) {
        const delta = pieceOf(record);
        return Step.Record({
          record,
          transient: true,
          whole: [],
          ...(delta === undefined ? {} : { delta }),
        });
      }
      return Step.Record({ record, transient: false, whole: wholeOf(record) });
    }
    case 'Requested':
      return Step.Requested({
        request: requestOf(
          opencode.question(out.request),
          opencode.requestId(out.request),
          out.request,
        ),
      });
    case 'Steered':
      return Step.Steered({ message: out.message });
    case 'Ended':
      return Step.Ended({
        status: out.status,
        ...(out.error === undefined ? {} : { error: out.error }),
        native: {
          status: out.status,
          ...(out.error === undefined ? {} : { error: out.error }),
        },
      });
  }
};

const steps = (outs: Stream.Stream<Out, OpenCodeError>) =>
  outs.pipe(Stream.map(stepOf), Stream.mapError(failed));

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

const startsWith = (
  rules: ReadonlyArray<Rule>,
  first: ReadonlyArray<Rule>,
): boolean => Equal.equals(rules.slice(0, first.length), first);

const applied =
  (
    service: OpenCodeService,
    input: RunInput<'opencode'>,
    { session: wanted, instructions }: Prepared,
  ): Prepare =>
  (sessionID) =>
    Effect.gen(function* () {
      const now = yield* service.session({ sessionID });
      const { permissions, model } = wanted;
      if (
        permissions !== undefined &&
        !startsWith(now.permissions ?? [], permissions)
      )
        yield* service.update({ sessionID, permissions });
      if (model !== undefined && !Equal.equals(now.model, model))
        yield* service.switchModel({ sessionID, model });
      const leavesPlan = input.policy !== undefined && now.agent === 'plan';
      const agent = wanted.agent ?? (leavesPlan ? BUILD : undefined);
      if (agent !== undefined && agent !== now.agent)
        yield* service.switchAgent({ sessionID, agent });
      yield* withInstructions(service, sessionID, instructions);
    });

const prepareOf = (
  service: OpenCodeService,
  clean: boolean,
  input: RunInput<'opencode'>,
): Effect.Effect<{ readonly prepare?: Prepare }, Failed> =>
  input.setup === undefined &&
  input.policy === undefined &&
  input.model === undefined &&
  input.native === undefined
    ? Effect.succeed({})
    : Effect.map(prepare(service, clean, input), (prepared) => ({
        prepare: applied(service, input, prepared),
      }));

const rulesFor = (asked: PermissionAsked['data']): ReadonlyArray<Rule> => {
  const save = asked.save ?? [];
  return (save.length === 0 ? ['*'] : save).map((resource) => ({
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
    const info = yield* service.session({ sessionID: session });
    const existing: ReadonlyArray<Rule> = info.permissions ?? [];
    yield* service.update({
      sessionID: session,
      permissions: [...existing, ...rulesFor(asked)],
    });
  });

const cancelForm = (
  service: OpenCodeService,
  session: SessionID,
  form: Extract<OpenCodeRequest, { readonly type: 'form.created' }>,
): Effect.Effect<void, Failed> =>
  Effect.gen(function* () {
    const client = yield* service.client.pipe(Effect.mapError(failed));
    const global = form.data.form.sessionID === GLOBAL;
    const directory = form.location?.directory;
    const cancel = client.session.form.cancel({
      sessionID: global ? GLOBAL : session,
      formID: form.data.form.id,
    });
    yield* (
      global && directory !== undefined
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
  const clean = service.clean;
  return {
    harness: 'opencode',
    capabilities: capabilitiesOf(clean),
    run: (input) =>
      withServers(
        service,
        input,
        Effect.succeed(input.cwd),
        Stream.unwrap(
          Effect.map(prepare(service, clean, input), (prepared) =>
            created(service, prepared, promptOf(input)).pipe(
              Stream.map(stepOf),
              Stream.mapError((error) =>
                error._tag === 'Failed' ? error : failed(error),
              ),
            ),
          ),
        ),
      ),
    send: (input) => {
      const sent = Stream.unwrap(
        Effect.map(prepareOf(service, clean, input), (prepared) =>
          steps(
            service.send({
              session: input.session as SessionID,
              prompt: promptOf(input),
              ...prepared,
              ...(input.mode === undefined ? {} : { mode: input.mode }),
            }),
          ),
        ),
      );
      return input.mode === 'steer'
        ? sent
        : withServers(service, input, folderOf(service, input.session), sent);
    },
    fork: (input) =>
      withServers(
        service,
        input,
        folderOf(service, input.session),
        Stream.unwrap(
          Effect.map(prepareOf(service, clean, input), (prepared) =>
            steps(
              service.fork({
                session: input.session as SessionID,
                ...(input.at === undefined
                  ? {}
                  : { before: input.at as NonNullable<ForkOptions['before']> }),
                prompt: promptOf(input),
                ...prepared,
              }),
            ),
          ),
        ),
      ),
    respond: (session, request, reply) =>
      Effect.suspend(() => {
        const id = session as SessionID;
        const native = request.native as OpenCodeRequest;
        if (
          native.type === 'permission.asked' &&
          reply?.['decision']?.choices[0] === 'always'
        )
          return allowForSession(service, id, native.data).pipe(
            Effect.mapError(notLive(session)),
          );
        const answer: Answer | undefined = opencode.answer(native, reply);
        if (answer === undefined)
          return native.type === 'form.created'
            ? cancelForm(service, id, native)
            : Effect.void;
        return service
          .respond(id, request.id, answer)
          .pipe(Effect.mapError(notLive(session)));
      }),
    cancel: (session) =>
      service
        .cancel(session as SessionID)
        .pipe(Effect.mapError(() => new NoSession({ session }))),
    status: statusOf(service),
  };
};
