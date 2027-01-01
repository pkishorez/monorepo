import {
  Deferred,
  Effect,
  Exit,
  Fiber,
  Layer,
  PubSub,
  Stream,
  type Take,
} from 'effect';
import type { Reply } from '../../shared/index.ts';
import {
  type Answer,
  type Client,
  type Event,
  type McpInput,
  type Methods,
  type OpenCodeAccounts,
  OpenCodeError,
  type Prompt,
  type SessionID,
  type SessionInfo,
  type SessionOptions,
  type UserMessage,
} from '../contract/index.js';
import { type Delivery, Driver, sessionOf } from '../shared/index.js';
import {
  methods,
  type Recording,
  recordings,
  type Step,
  session,
} from './recordings/index.js';
import { makeSpeaker, mcpOf, serversOf } from './speaker.ts';

export interface FakeOptions {
  readonly recordings?: Readonly<Record<string, Recording>>;
  readonly methods?: Readonly<Partial<Record<keyof Methods, unknown>>>;
  readonly accounts?: OpenCodeAccounts;
  /** What answers each prompt, in place of the recording named as it. */
  readonly reply?: Reply;
}

const MISSING = new OpenCodeError({ message: 'The fake has no accounts' });

const NO_ACCOUNTS: OpenCodeAccounts = {
  providers: Effect.fail(MISSING),
  signedIn: () => Effect.fail(MISSING),
  models: () => Effect.fail(MISSING),
  signIn: () => Effect.die(MISSING),
  useKey: () => Effect.die(MISSING),
  signOut: () => Effect.fail(MISSING),
  limits: () => Effect.fail(MISSING),
};

const AROUND = new Set([
  'session.inbox.enqueued',
  'session.inbox.delivered',
  'session.execution.started',
]);

const fixture = <A>(value: unknown) => value as A;

const recording = (events: unknown) => fixture<Recording>(events);

interface Fake {
  readonly bus: PubSub.PubSub<Take.Take<Event, OpenCodeError>>;
  readonly waiting: Map<string, Deferred.Deferred<Answer | null>>;
  info: SessionInfo;
  instructions: string | null;
  replay: Fiber.Fiber<void> | undefined;
  readonly jobs: Map<string, Info>;
  running: boolean;
}

const terminal = new Set([
  'session.execution.succeeded',
  'session.execution.failed',
  'session.execution.interrupted',
]);

const requestOf = (event: Event): string | undefined =>
  event.type === 'permission.asked'
    ? event.data.id
    : event.type === 'form.created'
      ? event.data.form.id
      : undefined;

const isEvent = (step: Step): step is Event => !('wait' in step);

type Info = Extract<
  Event,
  { readonly type: 'experimental.job.updated' }
>['data']['info'];

const steerOf = (event: Event, session: unknown): string | undefined =>
  event.type === 'session.inbox.enqueued' &&
  event.data.item.type === 'user' &&
  sessionOf(event) === session
    ? event.data.inboxID
    : undefined;

const inboxOf = (event: Event): string | undefined =>
  event.type === 'session.inbox.enqueued' ||
  event.type === 'session.inbox.delivered'
    ? event.data.inboxID
    : undefined;

export const layerFake = (options: FakeOptions = {}) =>
  Layer.effect(
    Driver,
    Effect.gen(function* () {
      const scope = yield* Effect.scope;
      const played = options.recordings ?? recordings;
      const answers: Readonly<Partial<Record<keyof Methods, unknown>>> =
        options.methods ?? methods;
      const fakes = new Map<string, Fake>();
      const servers = new Set<{ readonly input: McpInput }>();
      let count = 0;
      const fresh = (prefix: string) => {
        count += 1;
        return `${prefix}_fake${String(count).padStart(8, '0')}`;
      };

      const find = (id: SessionID) => {
        const fake = fakes.get(id);
        return fake === undefined
          ? Effect.fail(
              new OpenCodeError({ message: `Session not found: ${id}` }),
            )
          : Effect.succeed(fake);
      };

      const open = (given: SessionOptions, instructions: string | null) =>
        Effect.gen(function* () {
          const id = fresh('ses') as SessionID;
          const bus =
            yield* PubSub.unbounded<Take.Take<Event, OpenCodeError>>();
          const info = fixture<SessionInfo>({ ...session, ...given, id });
          fakes.set(id, {
            bus,
            info,
            instructions,
            waiting: new Map(),
            jobs: new Map(),
            replay: undefined,
            running: false,
          });
          return info;
        });

      const event = (type: string, data: object) =>
        fixture<Event>({ id: fresh('evt'), created: Date.now(), type, data });

      const publish = (fake: Fake, events: ReadonlyArray<Event>) =>
        Effect.forEach(events, (one) => PubSub.publish(fake.bus, [one]), {
          discard: true,
        });

      const waitFor = (fake: Fake, request: string) =>
        Effect.gen(function* () {
          const answered = yield* Deferred.make<Answer | null>();
          fake.waiting.set(request, answered);
          const answer = yield* Deferred.await(answered);
          yield* Effect.yieldNow;
          return answer;
        });

      const settle = (id: SessionID, request: string, answer: Answer | null) =>
        Effect.gen(function* () {
          const fake = yield* find(id);
          const waiting = fake.waiting.get(request);
          if (waiting === undefined)
            return yield* new OpenCodeError({
              message: `No pending request ${request}`,
            });
          fake.waiting.delete(request);
          yield* Deferred.succeed(waiting, answer);
        });

      const replay = (
        id: SessionID,
        fake: Fake,
        events: Recording,
        user: UserMessage,
      ) =>
        play(id, fake, events, user).pipe(
          Effect.flatMap((replayed) =>
            replayed.some((one) => isEvent(one) && terminal.has(one.type))
              ? Effect.void
              : Effect.asVoid(PubSub.publish(fake.bus, Exit.void)),
          ),
          Effect.ensuring(stop(fake)),
        );

      const stop = (fake: Fake) =>
        Effect.sync(() => {
          fake.running = false;
          fake.waiting.clear();
        });

      const speak = (
        id: SessionID,
        fake: Fake,
        reply: Reply,
        user: UserMessage,
        text: string,
      ) =>
        Effect.gen(function* () {
          const tell = (type: string, data: object) =>
            publish(fake, [event(type, { sessionID: id, ...data })]);
          const inbox = { inboxID: user.id };
          yield* tell('session.inbox.enqueued', {
            ...inbox,
            item: { type: 'user', payload: { text }, delivery: 'queue' },
          });
          yield* tell('session.execution.started', {});
          yield* tell('session.inbox.delivered', inbox);
          const mine = serversOf(
            [...servers].map(({ input }) => input),
            fake.info.permissions,
          );
          const { speaker, started, ended } = makeSpeaker(
            {
              tell,
              ask: (form) =>
                Effect.gen(function* () {
                  const request = fresh('frm');
                  yield* publish(fake, [
                    event('form.created', {
                      form: { ...form, id: request, sessionID: id },
                    }),
                  ]);
                  const answer = yield* waitFor(fake, request);
                  yield* answer === null
                    ? tell('form.cancelled', { id: request })
                    : tell('form.replied', { id: request, ...answer });
                  return answer;
                }),
              play: (name) =>
                Effect.asVoid(
                  play(
                    id,
                    fake,
                    (played[name] ?? []).filter(
                      (one) =>
                        !isEvent(one) ||
                        !(AROUND.has(one.type) || terminal.has(one.type)),
                    ),
                    user,
                  ),
                ),
            },
            mine,
          );
          yield* started;
          const why = yield* reply(
            {
              prompt: text,
              instructions: fake.instructions,
              mcp: mcpOf(mine),
            },
            speaker,
          ).pipe(
            Effect.match({ onSuccess: () => null, onFailure: (why) => why }),
          );
          yield* ended;
          fake.running = false;
          yield* why === null
            ? tell('session.execution.succeeded', {})
            : tell('session.execution.failed', { error: { message: why } });
        }).pipe(Effect.ensuring(stop(fake)));

      const play = (
        id: SessionID,
        fake: Fake,
        events: Recording,
        user: UserMessage,
      ) =>
        Effect.gen(function* () {
          const first = events[0];
          const original =
            first === undefined || !isEvent(first)
              ? undefined
              : sessionOf(first);
          const [own, ...steers] = events
            .filter(isEvent)
            .map((one) => steerOf(one, original))
            .filter((inbox) => inbox !== undefined);
          const kept = events.filter((one) => {
            const inbox = isEvent(one) ? inboxOf(one) : undefined;
            return inbox === undefined || !steers.includes(inbox);
          });
          const renamed = [
            ...(typeof original === 'string' ? [[original, id]] : []),
            ...(own === undefined ? [] : [[own, user.id]]),
            ...kept
              .filter(isEvent)
              .map(requestOf)
              .flatMap((request) =>
                request === undefined ? [] : [[request, fresh('per')]],
              ),
          ].reduce(
            (text, [from = '', to = '']) => text.replaceAll(from, to),
            JSON.stringify(kept),
          );
          const replayed = recording(JSON.parse(renamed));
          for (const one of replayed) {
            if (!isEvent(one)) {
              yield* Effect.sleep(one.wait);
              continue;
            }
            if (terminal.has(one.type) && sessionOf(one) === id)
              fake.running = false;
            if (one.type === 'experimental.job.updated') {
              const { info } = one.data;
              if (info.status === 'running') fake.jobs.set(info.id, info);
              else fake.jobs.delete(info.id);
            }
            yield* PubSub.publish(fake.bus, [one]);
            const request = requestOf(one);
            if (request !== undefined) yield* waitFor(fake, request);
          }
          return replayed;
        });

      const prompt = (id: SessionID, input: Prompt, delivery?: Delivery) =>
        Effect.gen(function* () {
          const fake = yield* find(id);
          const user = fixture<UserMessage>({
            id: fresh('msg'),
            sessionID: id,
            time: { created: new Date().toISOString() },
            type: 'user',
            payload: { text: input.text },
            delivery: delivery ?? 'steer',
          });
          if (delivery === 'steer' && fake.running) {
            yield* publish(fake, [
              event('session.inbox.enqueued', {
                sessionID: id,
                inboxID: user.id,
                item: { type: 'user', payload: { text: input.text }, delivery },
              }),
              event('session.inbox.delivered', {
                sessionID: id,
                inboxID: user.id,
              }),
            ]);
            return user;
          }
          const events = played[input.text] ?? Object.values(played)[0] ?? [];
          if (fake.replay !== undefined) yield* Fiber.interrupt(fake.replay);
          fake.running = true;
          fake.replay = yield* (
            options.reply === undefined
              ? replay(id, fake, events, user)
              : speak(id, fake, options.reply, user, input.text)
          ).pipe(Effect.forkIn(scope));
          return user;
        });

      const answer = (name: keyof Methods) => () =>
        name in answers
          ? Effect.succeed(answers[name] as never)
          : Effect.fail(
              new OpenCodeError({ message: `The fake has no ${name}` }),
            );

      const change = (id: SessionID, now: Partial<SessionInfo>) =>
        Effect.map(find(id), (fake) => {
          fake.info = { ...fake.info, ...now };
        });

      const client = fixture<Client>({
        session: {
          create: (given: SessionOptions) => open(given, null),
          form: {
            cancel: ({
              sessionID,
              formID,
            }: {
              readonly sessionID: SessionID;
              readonly formID: string;
            }) => settle(sessionID, formID, null),
          },
        },
        experimental: {
          session: {
            instructions: {
              entry: {
                put: ({
                  sessionID,
                  value,
                }: {
                  readonly sessionID: SessionID;
                  readonly value: string;
                }) =>
                  Effect.map(find(sessionID), (fake) => {
                    fake.instructions = value;
                  }),
              },
            },
          },
        },
      });

      const settings: Partial<Methods> =
        options.reply === undefined
          ? {}
          : {
              session: ({ sessionID }) =>
                Effect.map(
                  find(sessionID as SessionID),
                  ({ info }) => info as never,
                ),
              update: ({ sessionID, permissions }) =>
                change(
                  sessionID as SessionID,
                  fixture({ permissions }),
                ) as never,
              switchModel: ({ sessionID, model }) =>
                change(sessionID as SessionID, fixture({ model })) as never,
              switchAgent: ({ sessionID, agent }) =>
                change(sessionID as SessionID, fixture({ agent })) as never,
            };

      return Driver.of({
        create: (given) => open(given, null),
        fork: (input) =>
          Effect.flatMap(find(input.sessionID), ({ info, instructions }) =>
            open(info as SessionOptions, instructions),
          ),
        events: (id) =>
          Effect.gen(function* () {
            const fake = yield* find(id);
            const subscription = yield* PubSub.subscribe(fake.bus);
            return Stream.fromSubscription(subscription).pipe(
              Stream.flattenTake,
            );
          }),
        prompt,
        interrupt: (id) =>
          Effect.gen(function* () {
            const fake = yield* find(id);
            const running = fake.replay;
            if (!fake.running || running === undefined) return;
            yield* Fiber.interrupt(running);
            yield* publish(fake, [
              event('session.execution.interrupted', {
                sessionID: id,
                reason: 'user',
              }),
            ]);
          }),
        reply: settle,
        stopJob: (id, job) =>
          Effect.gen(function* () {
            const fake = yield* find(id);
            const info = fake.jobs.get(job);
            if (info === undefined)
              return yield* new OpenCodeError({ message: `No job ${job}` });
            fake.jobs.delete(job);
            if (!fake.running && fake.replay !== undefined)
              yield* Fiber.interrupt(fake.replay);
            yield* publish(fake, [
              event('experimental.job.updated', {
                info: { ...info, status: 'cancelled' },
              }),
            ]);
          }),
        methods: {
          sessions: answer('sessions'),
          session: answer('session'),
          messages: answer('messages'),
          message: answer('message'),
          context: answer('context'),
          diff: answer('diff'),
          compact: answer('compact'),
          revert: answer('revert'),
          unrevert: answer('unrevert'),
          commitRevert: answer('commitRevert'),
          update: answer('update'),
          remove: answer('remove'),
          switchModel: answer('switchModel'),
          switchAgent: answer('switchAgent'),
          permissions: answer('permissions'),
          forms: answer('forms'),
          providers: answer('providers'),
          models: answer('models'),
          defaultModel: answer('defaultModel'),
          agents: answer('agents'),
          commands: answer('commands'),
          skills: answer('skills'),
          config: answer('config'),
          mcp: answer('mcp'),
          usageLimits: answer('usageLimits'),
          integrations: answer('integrations'),
          info: answer('info'),
          ...settings,
        },
        addMcp: (input) =>
          Effect.asVoid(
            Effect.acquireRelease(
              Effect.sync(() => {
                const held = { input };
                servers.add(held);
                return held;
              }),
              (held) => Effect.sync(() => servers.delete(held)),
            ),
          ),
        accounts: options.accounts ?? NO_ACCOUNTS,
        client:
          options.reply === undefined
            ? Effect.fail(
                new OpenCodeError({
                  message: 'The fake has no OpenCode client',
                }),
              )
            : Effect.succeed(client),
      });
    }),
  );
