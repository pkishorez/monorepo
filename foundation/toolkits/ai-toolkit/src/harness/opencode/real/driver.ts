import {
  type Cause,
  Deferred,
  Effect,
  Exit,
  Layer,
  Queue,
  RcMap,
  Schema,
  Scope,
  Stream,
  SynchronizedRef,
} from 'effect';
import { FetchHttpClient } from 'effect/http';
import {
  type Client,
  type Event,
  type FormAnswer,
  type FormCreated,
  type McpInput,
  OpenCodeError,
  type PermissionAsked,
  type SessionID,
  type UserMessage,
} from '../contract/index.js';
import { Driver, GLOBAL, sessionOf } from '../shared/index.js';
import { makeAccounts } from './accounts/index.ts';
import { type HostInput, hostOptions } from './host.js';
import { loadSdk } from './sdk.ts';

const messageOf = (cause: unknown): string =>
  cause instanceof Error && cause.message !== ''
    ? cause.message
    : typeof cause === 'object' && cause !== null && '_tag' in cause
      ? String(cause._tag)
      : String(cause);

export const toError = (cause: unknown) =>
  new OpenCodeError({ message: messageOf(cause), cause });

const CONNECTS_WITHIN = '15 seconds';

const globalFormOf = (event: Event): string | undefined => {
  if (event.type === 'form.created')
    return event.data.form.sessionID === GLOBAL
      ? event.data.form.id
      : undefined;
  if (event.type === 'form.replied' || event.type === 'form.cancelled')
    return event.data.sessionID === GLOBAL ? event.data.id : undefined;
  return undefined;
};

const directoryOf = (event: Event): string | undefined =>
  'location' in event ? event.location?.directory : undefined;

const events = (client: Client, id: SessionID, globals: Map<string, string>) =>
  Effect.gen(function* () {
    const info = yield* client.session
      .get({ sessionID: id })
      .pipe(Effect.mapError(toError));
    const directory: string = info.location.directory;
    const family = new Set<unknown>([id]);
    const mine = (event: Event): boolean => {
      if (event.type === 'session.created' && family.has(event.data.parentID))
        family.add(event.data.sessionID);
      if (family.has(sessionOf(event))) {
        if (event.type === 'session.tool.progress')
          family.add(event.data.metadata['sessionID'] ?? id);
        return true;
      }
      const form = globalFormOf(event);
      if (form === undefined || directoryOf(event) !== directory) return false;
      if (event.type === 'form.created') globals.set(form, directory);
      else globals.delete(form);
      return true;
    };
    const queue = yield* Queue.unbounded<Event, OpenCodeError | Cause.Done>();
    const connected = yield* Deferred.make<void, OpenCodeError>();
    const subscription: Stream.Stream<Event, unknown> =
      client.event.subscribe();
    yield* subscription.pipe(
      Stream.runForEach((event: Event) =>
        event.type === 'server.connected'
          ? Deferred.succeed(connected, undefined)
          : mine(event)
            ? Queue.offer(queue, event)
            : Effect.void,
      ),
      Effect.matchEffect({
        onFailure: (cause) =>
          Deferred.fail(connected, toError(cause)).pipe(
            Effect.andThen(Queue.fail(queue, toError(cause))),
          ),
        onSuccess: () =>
          Deferred.fail(
            connected,
            new OpenCodeError({
              message: 'OpenCode closed its event stream before connecting',
            }),
          ).pipe(Effect.andThen(Queue.end(queue))),
      }),
      Effect.forkScoped,
    );
    yield* Deferred.await(connected);
    return Stream.fromQueue(queue);
  });

const configOf = ({ name, server }: McpInput, files: string | undefined) =>
  loadSdk(files).pipe(
    Effect.flatMap(({ Config }) =>
      Schema.decodeUnknownEffect(Config.Info)({
        mcp: { servers: { [name]: { ...server, codemode: false } } },
      }),
    ),
    Effect.map((config) => config.mcp!.servers![name]!),
    Effect.mapError(toError),
  );

const connected = (client: Client, { directory, name }: McpInput) =>
  Effect.gen(function* () {
    while (true) {
      const listed = yield* client.mcp
        .list({ location: { directory } })
        .pipe(Effect.mapError(toError));
      const status = listed.data.find((one) => one.name === name)?.status;
      if (status?.status === 'connected') return;
      if (status !== undefined && status.status !== 'pending')
        return yield* new OpenCodeError({
          message: `OpenCode could not connect to the MCP server ${name}: ${'error' in status ? status.error : status.status}`,
        });
      yield* Effect.sleep('50 millis');
    }
  }).pipe(
    Effect.timeoutOrElse({
      duration: CONNECTS_WITHIN,
      orElse: () =>
        Effect.fail(
          new OpenCodeError({
            message: `OpenCode did not connect to the MCP server ${name} in time`,
          }),
        ),
    }),
  );

const addMcp = (client: Client, input: McpInput, files: string | undefined) =>
  Effect.gen(function* () {
    const { mcp } = client.experimental;
    const at = {
      server: input.name,
      location: { directory: input.directory },
    };
    const config = yield* configOf(input, files);
    yield* Effect.acquireRelease(
      mcp.add({ ...at, config }).pipe(Effect.mapError(toError)),
      () => Effect.ignore(mcp.remove(at)),
    );
    yield* connected(client, input);
  });

export const layerReal = (options: HostInput) =>
  Layer.effect(
    Driver,
    Effect.gen(function* () {
      const scope = yield* Effect.scope;
      const started = yield* SynchronizedRef.make<Client | undefined>(
        undefined,
      );
      const start = Effect.gen(function* () {
        const hold = yield* Scope.fork(scope);
        const host: Effect.Effect<Client, unknown, Scope.Scope> = hostOptions(
          options,
        ).pipe(
          Effect.flatMap((made) =>
            Effect.flatMap(loadSdk(options.files), ({ OpenCode }) =>
              OpenCode.create(made),
            ),
          ),
        );
        return yield* host.pipe(
          Effect.catchDefect((defect) => Effect.fail(defect)),
          Effect.mapError(toError),
          Scope.provide(hold),
          Effect.onError(() => Scope.close(hold, Exit.void)),
        );
      });
      const client = SynchronizedRef.modifyEffect(started, (current) =>
        current === undefined
          ? start.pipe(Effect.map((made) => [made, made] as const))
          : Effect.succeed([current, current] as const),
      );
      const via =
        <A extends ReadonlyArray<unknown>, R>(
          pick: (client: Client) => (...args: A) => Effect.Effect<R, unknown>,
        ) =>
        (...args: A) =>
          client.pipe(
            Effect.flatMap((made) =>
              pick(made)(...args).pipe(Effect.mapError(toError)),
            ),
          );
      const servers: RcMap.RcMap<McpInput, void, OpenCodeError> =
        yield* RcMap.make({
          lookup: (input: McpInput) =>
            Effect.flatMap(client, (made) =>
              addMcp(made, input, options.files),
            ),
        });
      const globals = new Map<string, string>();
      const replyForm = (
        id: SessionID,
        formID: string,
        answer: FormAnswer,
      ): Effect.Effect<void, OpenCodeError> =>
        Effect.suspend(() => {
          const directory = globals.get(formID);
          const reply = via((made) => made.session.form.reply);
          if (directory === undefined)
            return reply({
              ...answer,
              sessionID: id,
              formID: formID as FormCreated['data']['form']['id'],
            });
          return reply({
            ...answer,
            sessionID: GLOBAL,
            formID: formID as FormCreated['data']['form']['id'],
          }).pipe(
            Effect.provideService(FetchHttpClient.RequestInit, {
              headers: {
                'x-opencode-directory': encodeURIComponent(directory),
              },
            }),
            Effect.tap(() => Effect.sync(() => globals.delete(formID))),
          );
        });
      const prompt = via(
        (
          made,
        ): ((
          input: Parameters<Client['session']['prompt']>[0],
        ) => Effect.Effect<UserMessage, unknown>) => made.session.prompt,
      );
      return Driver.of({
        create: via((made) => made.session.create),
        fork: via((made) => made.session.fork),
        events: (id) =>
          client.pipe(Effect.flatMap((made) => events(made, id, globals))),
        prompt: (id, input, delivery) =>
          prompt({ ...input, sessionID: id, delivery }),
        interrupt: (id) =>
          via((made) => made.session.interrupt)({ sessionID: id }).pipe(
            Effect.asVoid,
          ),
        reply: (id, requestId, answer) =>
          'decision' in answer
            ? via((made) => made.permission.reply)({
                ...answer,
                sessionID: id,
                requestID: requestId as PermissionAsked['data']['id'],
              })
            : replyForm(id, requestId, answer),
        stopJob: (id, job) =>
          via((made) => made.experimental.job.cancel)({
            id: job,
          }).pipe(Effect.asVoid),
        methods: {
          sessions: via((made) => made.session.list),
          session: via((made) => made.session.get),
          messages: via((made) => made.message.list),
          message: via((made) => made.session.message.get),
          context: via((made) => made.session.context),
          diff: via((made) => made.session.diff),
          compact: via((made) => made.session.compact),
          revert: via((made) => made.session.revert.stage),
          unrevert: via((made) => made.session.revert.clear),
          commitRevert: via((made) => made.session.revert.commit),
          update: via((made) => made.session.update),
          remove: via((made) => made.session.remove),
          switchModel: via((made) => made.session.switchModel),
          switchAgent: via((made) => made.session.switchAgent),
          permissions: via((made) => made.permission.list),
          forms: via((made) => made.session.form.list),
          providers: via((made) => made.provider.list),
          models: via((made) => made.model.list),
          defaultModel: via((made) => made.model.default),
          agents: via((made) => made.agent.list),
          commands: via((made) => made.command.list),
          skills: via((made) => made.skill.list),
          config: via((made) => made.config.get),
          mcp: via((made) => made.mcp.list),
          usageLimits: via((made) => made.usage.limits),
          integrations: via((made) => made.integration.list),
          info: via((made) => made.server.info),
        },
        addMcp: (input) => RcMap.get(servers, input),
        accounts: makeAccounts(client, options.home ?? process.cwd()),
        client,
      });
    }),
  );
