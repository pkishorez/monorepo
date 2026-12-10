import { readdirSync } from 'node:fs';
import { join } from 'node:path';
import { Effect, Stream } from 'effect';
import { FetchHttpClient } from 'effect/http';
import type {
  Answer,
  Event as OpenCodeEvent,
  ForkOptions,
  NotLive as OpenCodeNotLive,
  OpenCodeError,
  OpenCodeService,
  Out,
  PermissionAsked,
  Prompt,
  Request as OpenCodeRequest,
  SessionID,
  SessionOptions,
} from '../../harness/opencode/contract/index.ts';
import { opencode } from '../../projection/index.ts';
import {
  AgentError,
  NotLive,
  type Capabilities,
  type Policy,
  type RunInput,
} from '../contract/index.ts';
import { Step, type Adapter, type Piece } from './adapter.ts';
import { requestOf } from './request.ts';

export interface OpenCodeOptions {
  readonly clean?: boolean;
}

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

const refuse = (message: string) => new AgentError({ message });

const failed = (error: OpenCodeError) =>
  new AgentError({ message: error.message, cause: error });

const notLive =
  (session: string) =>
  (error: OpenCodeNotLive | OpenCodeError): NotLive | AgentError =>
    error._tag === 'NotLive' ? new NotLive({ session }) : failed(error);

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
): Effect.Effect<ReadonlyArray<string>, AgentError> =>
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

interface ModelRef {
  readonly model?: {
    readonly providerID: string;
    readonly id: string;
    readonly variant?: string;
  };
}

const modelOf = (input: RunInput): Effect.Effect<ModelRef, AgentError> => {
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
  input: RunInput,
): Effect.Effect<Prepared, AgentError> =>
  Effect.gen(function* () {
    const setup = input.setup ?? {};
    const none = setup.defaults === 'none';
    if (none && !clean)
      return yield* refuse(
        "OpenCode leaves out the user's settings and MCP servers only for its whole host: build OpenCodeReal.layer({ host }) clean and give the adapter { clean: true }",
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
    const servers = Object.keys(setup.mcp ?? {});
    if (servers.length > 0) {
      const absent = yield* loaded(service.mcp({ location }), 'name', servers);
      if (absent.length > 0)
        return yield* refuse(
          `OpenCode adds MCP servers only in its host config: ${absent.join(', ')} not found`,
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
    return {
      session: {
        location,
        ...(rules.length === 0 ? {} : { permissions: rules }),
        ...(input.policy?.plan === true ? { agent: 'plan' } : {}),
        ...(yield* modelOf(input)),
        ...native,
      } as SessionOptions,
      instructions: setup.instructions,
    };
  });

const promptOf = (input: RunInput): Prompt =>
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
      return Step.Started({ session: out.id });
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
): Effect.Effect<void, AgentError> =>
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
          cause instanceof AgentError
            ? cause
            : new AgentError({
                message: `OpenCode did not take the instructions: ${String(cause)}`,
                cause,
              }),
        ),
      );

const created = (
  service: OpenCodeService,
  prepared: Prepared,
  prompt: Prompt,
): Stream.Stream<Out, OpenCodeError | AgentError> => {
  const instructions = prepared.instructions;
  if (instructions === undefined)
    return service.create({ session: prepared.session, prompt });
  return Stream.unwrap(
    Effect.gen(function* () {
      const client = yield* service.client;
      const info = yield* client.session
        .create(prepared.session)
        .pipe(
          Effect.mapError(
            (cause) => new AgentError({ message: String(cause), cause }),
          ),
        );
      yield* withInstructions(service, info.id, instructions);
      return service.send({ sessionID: info.id, prompt });
    }),
  );
};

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
): Effect.Effect<void, AgentError> =>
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
      Effect.mapError(
        (cause) => new AgentError({ message: String(cause), cause }),
      ),
    );
  });

export const opencodeAdapter = (
  service: OpenCodeService,
  options: OpenCodeOptions = {},
): Adapter => {
  const clean = options.clean === true;
  return {
    harness: 'opencode',
    capabilities: capabilitiesOf(clean),
    run: (input) =>
      Stream.unwrap(
        Effect.map(prepare(service, clean, input), (prepared) =>
          created(service, prepared, promptOf(input)).pipe(
            Stream.map(stepOf),
            Stream.mapError((error) =>
              error._tag === 'AgentError' ? error : failed(error),
            ),
          ),
        ),
      ),
    send: (input) =>
      steps(
        service.send({
          sessionID: input.session as SessionID,
          prompt: promptOf(input),
          ...(input.mode === undefined ? {} : { mode: input.mode }),
        }),
      ),
    fork: (input) =>
      steps(
        service.fork({
          sessionID: input.session as SessionID,
          ...(input.at === undefined
            ? {}
            : { before: input.at as NonNullable<ForkOptions['before']> }),
          prompt: promptOf(input),
        }),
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
        .pipe(Effect.mapError(() => new NotLive({ session }))),
  };
};
