import { Effect, Stream } from 'effect';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { Agents, Cloud } from '@kestack/connect-hub/testing';
import { hubAgentsLayer, hubCloudLayer } from '../frame.ts';
import { CONNECT, DEV, makeWorld, ready, type World } from '../world.ts';

type ChatEvent = Stream.Success<ReturnType<Agents['Service']['start']>>;

let world: World;
let id: string;

beforeAll(async () => {
  world = await makeWorld('agents');
  world.signIn(DEV);
  await world.computer('agents');
  ({ id } = await world.connection());
  await world.hub((hub) =>
    hub.Install({ id, plugin: 'todos', runner: 'process' }),
  );
  await world.connection(ready('todos'), { timeout: 120_000 });
}, 180_000);

afterAll(() => world.close());

const onHub = <A, E>(
  program: (hub: {
    readonly cloud: Cloud['Service'];
    readonly agents: Agents['Service'];
  }) => Effect.Effect<A, E>,
) =>
  Effect.runPromise(
    Effect.gen(function* () {
      return yield* program({ cloud: yield* Cloud, agents: yield* Agents });
    }).pipe(
      Effect.provide(hubCloudLayer(CONNECT)),
      Effect.provide(hubAgentsLayer(CONNECT)),
      Effect.scoped,
    ),
  );

const until =
  (ends: (event: ChatEvent) => boolean) =>
  <E>(events: Stream.Stream<ChatEvent, E>) =>
    events.pipe(
      Stream.takeUntil((event) => ends(event) || event._tag === 'Failed'),
      Stream.runCollect,
      Effect.map((all) => Array.from(all)),
    );

const TODOS = { plugin: 'todos', account: DEV.id };

const titles = () =>
  onHub(({ cloud }) =>
    cloud.call(TODOS, { computer: id, action: 'list_todos' }),
  ).then((listed) =>
    (listed as { todos: ReadonlyArray<{ title: string }> }).todos.map(
      ({ title }) => title,
    ),
  );

describe('an agent Chat, from the Hub through the Worker to the Computer', () => {
  it('holds a danger call for approval, and makes it once approved', async () => {
    const at = { account: DEV.id, computer: id };
    const milk = (await onHub(({ cloud }) =>
      cloud.call(TODOS, {
        computer: id,
        action: 'add_todo',
        input: { title: 'Buy milk' },
      }),
    )) as { readonly id: string };
    await onHub(({ agents }) => agents.setAgent(at, 'claude', true));

    const started = await onHub(({ agents }) =>
      until((event) => event._tag === 'Ended')(
        agents.start(at, {
          plugin: 'todos',
          target: id,
          model: { provider: 'claude', model: 'claude-small' },
          text: `call remove_todo ${JSON.stringify({ id: milk.id })}`,
          skill: null,
        }),
      ),
    );
    const chat = started.find((event) => event._tag === 'Started');
    const held = started.find((event) => event._tag === 'ApprovalHeld');
    expect(chat).toBeDefined();
    expect(held).toMatchObject({
      action: 'remove_todo',
      input: { id: milk.id },
      risk: 'danger',
    });
    expect(started.at(-1)).toMatchObject({
      _tag: 'Ended',
      outcome: 'waiting',
    });
    expect(await titles()).toEqual(['Buy milk']);

    const chatId = chat?._tag === 'Started' ? chat.chat : '';
    const approval = held?._tag === 'ApprovalHeld' ? held.approval : '';
    await onHub(({ agents }) =>
      agents.respond(at, {
        plugin: 'todos',
        chat: chatId,
        target: id,
        approval,
        approve: true,
      }),
    );
    await vi.waitFor(async () => expect(await titles()).toEqual([]), {
      timeout: 30_000,
      interval: 200,
    });
    const opened = await onHub(({ agents }) =>
      until((event) => event._tag === 'Ended' && event.outcome === 'completed')(
        agents.open(at, { plugin: 'todos', chat: chatId }),
      ),
    );
    expect(opened).toContainEqual(
      expect.objectContaining({
        _tag: 'ApprovalAnswered',
        approval,
        approved: true,
      }),
    );
    expect(
      (await onHub(({ agents }) => agents.chats(at, 'todos'))).map(
        (each) => each.id,
      ),
    ).toContain(chatId);
  });
});
