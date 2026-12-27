import { describe, expect, it } from '@effect/vitest';
import { Effect, Layer, Stream } from 'effect';
import {
  type Answer,
  type OpenCodeService,
  type RunInput as OpenCodeRunInput,
  type SessionID,
} from '../../harness/opencode/contract/index.ts';
import { makeOpenCode } from '../../harness/opencode/fake/index.ts';
import { agent as projector, type Reply } from '../../projection/index.ts';
import {
  Agent,
  makeAgent,
  type AgentError,
  type Entry,
  type Event,
  type Request,
  type RunInput,
} from '../index.ts';

const cwd = '/tmp/opencode-e2e';

interface Calls {
  readonly created: Array<OpenCodeRunInput>;
  readonly answered: Array<Answer>;
  readonly updated: Array<unknown>;
  readonly served: Array<unknown>;
}

const spied = (service: OpenCodeService, calls: Calls): OpenCodeService => ({
  ...service,
  run: (input) => {
    calls.created.push(input);
    return service.run(input);
  },
  respond: (id, request, answer) => {
    calls.answered.push(answer);
    return service.respond(id, request, answer);
  },
  update: (input) => {
    calls.updated.push(input);
    return service.update(input);
  },
  addMcp: ({ server }) =>
    Effect.acquireRelease(
      Effect.sync(() => void calls.served.push(server)),
      () => Effect.sync(() => void calls.served.push('removed')),
    ),
});

const fresh = (): Calls => ({
  created: [],
  answered: [],
  updated: [],
  served: [],
});

const agent =
  (calls: Calls = fresh(), clean = false) =>
  <A, E>(effect: Effect.Effect<A, E, Agent>) =>
    Effect.provide(
      effect,
      Layer.effect(
        Agent,
        Effect.gen(function* () {
          const service = yield* makeOpenCode({
            linger: '10 millis',
            ...(clean ? { defaults: 'none' as const } : {}),
          });
          return yield* makeAgent(spied(service, calls));
        }),
      ),
    );

const input = (
  prompt: string,
  extra: Partial<RunInput<'opencode'>> = {},
): RunInput<'opencode'> => ({
  cwd,
  prompt,
  ...extra,
});

const messageOf = (error: AgentError): string =>
  error._tag === 'Failed' ? error.message : error._tag;

const collect = <E>(stream: Stream.Stream<Entry, E>) =>
  Effect.map(Stream.runCollect(stream), (entries) => [...entries]);

const events = (entries: ReadonlyArray<Entry>): ReadonlyArray<Event> =>
  entries.map((entry) => entry.event);

const tags = (entries: ReadonlyArray<Entry>) =>
  events(entries)
    .map((event) => event._tag)
    .filter((tag) => tag !== 'Record');

const ended = (entries: ReadonlyArray<Entry>) => {
  const last = entries.at(-1)?.event;
  if (last?._tag !== 'Ended') throw new Error('No Ended last');
  return last;
};

const requested = (entries: ReadonlyArray<Entry>): Request => {
  const found = events(entries).find((event) => event._tag === 'Requested');
  if (found?._tag !== 'Requested') throw new Error('No Requested');
  return found.request;
};

const answering = (prompt: string, reply: Reply) =>
  Effect.gen(function* () {
    const service = yield* Agent;
    return yield* collect(
      service
        .run(input(prompt))
        .pipe(
          Stream.tap((entry) =>
            entry.event._tag === 'Requested'
              ? service.respond(entry.session, entry.event.request.id, reply)
              : Effect.void,
          ),
        ),
    );
  });

const recordTypes = (entries: ReadonlyArray<Entry>) =>
  events(entries).flatMap((event) =>
    event._tag === 'Record' ? [(event.record as { type: string }).type] : [],
  );

describe('the Agent over the fake OpenCode', () => {
  it.effect('a Run is Started, Prompted, its Text, then Ended', () =>
    Effect.gen(function* () {
      const service = yield* Agent;
      const entries = yield* collect(service.run(input('create')));
      expect(tags(entries)).toEqual(['Started', 'Prompted', 'Text', 'Ended']);
      expect(entries.every((entry) => entry.harness === 'opencode')).toBe(true);
      const text = events(entries).find((event) => event._tag === 'Text');
      expect(text).toMatchObject({ offset: 0, text: 'hi', channel: 'text' });
      expect(recordTypes(entries)).not.toContain('session.text.delta');
      expect(recordTypes(entries)).toContain('session.text.ended');
      expect(ended(entries)).toMatchObject({
        status: 'completed',
        text: 'hi',
      });
    }).pipe(agent()),
  );

  it.effect('raw keeps every piece as a record', () =>
    Effect.gen(function* () {
      const service = yield* Agent;
      const entries = yield* collect(
        service.run(input('create', { stream: 'raw' })),
      );
      expect(recordTypes(entries)).toContain('session.text.delta');
      expect(ended(entries).text).toBe('hi');
    }).pipe(agent()),
  );

  it.effect('a permission is Requested, then Answered once', () => {
    const calls = fresh();
    return Effect.gen(function* () {
      const entries = yield* answering('permission', {
        decision: { choices: ['allow'] },
      });
      const request = requested(entries);
      expect(request.kind).toBe('approval');
      expect(request.title).toBe('Run echo hi?');
      expect(request.call).toEqual(expect.any(String));
      expect(request.items[0]?.choices.map((choice) => choice.id)).toEqual([
        'allow',
        'always',
        'deny',
      ]);
      expect(tags(entries)).toContain('Answered');
      expect(tags(entries)).not.toContain('Expired');
      expect(calls.answered).toEqual([{ decision: 'once' }]);
      expect(calls.updated).toEqual([]);
      expect(ended(entries).status).toBe('completed');
    }).pipe(agent(calls));
  });

  it.effect('a deny rejects with the feedback', () => {
    const calls = fresh();
    return Effect.gen(function* () {
      yield* answering('permission', {
        decision: { choices: ['deny'], text: 'not now' },
      });
      expect(calls.answered).toEqual([
        { decision: 'reject', message: 'not now' },
      ]);
    }).pipe(agent(calls));
  });

  it.effect('always is once, then a rule on the session', () => {
    const calls = fresh();
    return Effect.gen(function* () {
      const entries = yield* answering('permission', {
        decision: { choices: ['always'] },
      });
      expect(calls.answered).toEqual([{ decision: 'once' }]);
      expect(calls.updated).toEqual([
        {
          sessionID: entries[0]?.session,
          permissions: [
            { action: 'shell', resource: 'echo *', effect: 'allow' },
          ],
        },
      ]);
      expect(tags(entries)).toContain('Answered');
      expect(ended(entries).status).toBe('completed');
    }).pipe(agent(calls));
  });

  it.effect('cancel expires the open request and ends cancelled', () =>
    Effect.gen(function* () {
      const service = yield* Agent;
      const entries = yield* collect(
        service
          .run(input('permission'))
          .pipe(
            Stream.tap((entry) =>
              entry.event._tag === 'Requested'
                ? service.cancel(entry.session)
                : Effect.void,
            ),
          ),
      );
      const order = tags(entries);
      expect(order).toContain('Expired');
      expect(order).not.toContain('Answered');
      expect(order.indexOf('Expired')).toBeLessThan(order.indexOf('Ended'));
      expect(ended(entries).status).toBe('cancelled');
    }).pipe(agent()),
  );

  it.effect('an MCP form filed under global is the Run’s question', () => {
    const calls = fresh();
    return Effect.gen(function* () {
      const entries = yield* answering('elicitation', {
        colour: { choices: ['blue'] },
      });
      const request = requested(entries);
      expect(request.kind).toBe('question');
      expect(request.title).toBe('Pick a colour');
      expect(request.items).toEqual([
        expect.objectContaining({
          id: 'colour',
          choices: [
            { id: 'red', label: 'red' },
            { id: 'blue', label: 'blue' },
          ],
        }),
      ]);
      expect(calls.answered).toEqual([{ answer: { colour: 'blue' } }]);
      expect(tags(entries)).toContain('Answered');
      expect(ended(entries).status).toBe('completed');
      expect(ended(entries).text).toContain('blue');
    }).pipe(agent(calls));
  });

  it.effect('policy, plan and model become the session options', () => {
    const calls = fresh();
    return Effect.gen(function* () {
      const service = yield* Agent;
      yield* collect(
        service.run(
          input('create', {
            policy: { level: 'edits', plan: true },
            model: { id: 'openrouter/upstage/solar-mini-4-5', effort: 'low' },
          }),
        ),
      );
      expect(calls.created[0]?.options).toEqual({
        location: { directory: cwd },
        permissions: [
          { action: 'shell', resource: '*', effect: 'ask' },
          { action: 'external_directory', resource: '*', effect: 'ask' },
          { action: 'edit', resource: '*', effect: 'allow' },
        ],
        agent: 'plan',
        model: {
          providerID: 'openrouter',
          id: 'upstage/solar-mini-4-5',
          variant: 'low',
        },
      });
      yield* collect(
        service.run(input('create', { policy: { level: 'full' } })),
      );
      expect(calls.created[1]?.options?.permissions).toEqual([
        { action: '*', resource: '*', effect: 'allow' },
      ]);
    }).pipe(agent(calls));
  });

  it.effect("a clean host hides the user's skills for the Run", () => {
    const calls = fresh();
    return Effect.gen(function* () {
      const service = yield* Agent;
      expect(service.capabilities.clean).toEqual({
        settings: true,
        skills: true,
        mcp: true,
      });
      yield* collect(
        service.run(input('create', { setup: { defaults: 'none' } })),
      );
      expect(calls.created[0]?.options?.permissions).toEqual([
        { action: 'skill', resource: '*', effect: 'deny' },
      ]);
    }).pipe(agent(calls, true));
  });

  it.effect('setup refuses what the host cannot give', () =>
    Effect.gen(function* () {
      const service = yield* Agent;
      expect(service.capabilities.clean).toEqual({
        settings: false,
        skills: true,
        mcp: false,
      });
      const none = yield* Effect.flip(
        collect(service.run(input('create', { setup: { defaults: 'none' } }))),
      );
      expect(messageOf(none)).toContain('host');
      const model = yield* Effect.flip(
        collect(service.run(input('create', { model: { id: 'haiku' } }))),
      );
      expect(messageOf(model)).toContain('provider/model');
    }).pipe(agent()),
  );

  it.effect(
    'gives its MCP servers to each Run, and takes them back after',
    () => {
      const calls = fresh();
      return Effect.gen(function* () {
        const service = yield* Agent;
        const door = (port: number) => ({
          setup: {
            mcp: {
              door: {
                url: `http://127.0.0.1:${port}/mcp`,
                headers: { authorization: `Bearer ${port}` },
              },
            },
          },
        });
        const first = yield* collect(service.run(input('create', door(1))));
        yield* collect(
          service.send({
            ...input('send', door(2)),
            session: first[0]!.session,
          }),
        );
        const given = (port: number) => ({
          type: 'remote',
          url: `http://127.0.0.1:${port}/mcp`,
          headers: { authorization: `Bearer ${port}` },
        });
        expect(calls.served).toEqual([
          given(1),
          'removed',
          given(2),
          'removed',
        ]);
      }).pipe(agent(calls));
    },
  );

  it.effect('every stored event projects on its own', () =>
    Effect.gen(function* () {
      const entries = yield* answering('permission', {
        decision: { choices: ['allow'] },
      });
      const parts = entries.flatMap((entry, index) => {
        const message = projector.project({ id: String(index), entry });
        return message === undefined
          ? []
          : message.parts.map((part) =>
              part.type === 'tool' || part.type === 'question'
                ? `${part.type}:${part.kind}`
                : part.type,
            );
      });
      expect(parts).toEqual(
        expect.arrayContaining([
          'prompt',
          'tool:command',
          'question:approval',
          'answered',
          'result',
          'chunk',
          'end',
        ]),
      );
      expect(parts).not.toContain('text');
      expect(parts.at(-1)).toBe('end');
    }).pipe(agent()),
  );

  it.effect('a send applies policy, plan and model to the session', () =>
    Effect.gen(function* () {
      const inner = yield* makeOpenCode();
      const changes: Array<unknown> = [];
      const recorded = yield* inner.session({ sessionID: 'any' as SessionID });
      let now: typeof recorded = recorded;
      const change = (next: Partial<typeof recorded>) =>
        Effect.sync(() => {
          changes.push(next);
          now = { ...now, ...next };
        });
      const service = yield* makeAgent({
        ...inner,
        session: () => Effect.sync(() => now),
        update: ({ permissions = [] }) => change({ permissions }),
        switchModel: ({ model }) => change({ model }),
        switchAgent: ({ agent: next }) => change({ agent: next }),
      });
      const [first] = yield* collect(service.run(input('create')));
      const send = (extra: Partial<RunInput<'opencode'>>) =>
        collect(
          service.send({
            ...input('create', extra),
            session: first?.session ?? '',
          }),
        ).pipe(Effect.map(() => changes.splice(0)));
      const full = [{ action: '*', resource: '*', effect: 'allow' }];
      expect(
        yield* send({
          policy: { level: 'full', plan: true },
          model: { id: 'openai/gpt' },
        }),
      ).toEqual([
        { permissions: full },
        { model: { providerID: 'openai', id: 'gpt' } },
        { agent: 'plan' },
      ]);
      expect(yield* send({})).toEqual([]);
      now = {
        ...now,
        permissions: [
          ...(now.permissions ?? []),
          { action: 'shell', resource: 'ls', effect: 'allow' },
        ],
      };
      expect(yield* send({ policy: { level: 'full' } })).toEqual([
        { agent: 'build' },
      ]);
      const [ask] = yield* send({
        policy: { level: 'ask' },
        native: {
          permissions: [{ action: 'edit', resource: 'a.ts', effect: 'allow' }],
        },
      });
      expect(ask).toMatchObject({
        permissions: [
          { action: 'shell', effect: 'ask' },
          { action: 'edit', effect: 'ask' },
          { action: 'external_directory', effect: 'ask' },
          { action: 'edit', resource: 'a.ts', effect: 'allow' },
        ],
      });
    }).pipe(Effect.scoped),
  );
});
