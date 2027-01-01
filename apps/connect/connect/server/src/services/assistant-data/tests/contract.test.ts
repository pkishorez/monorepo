import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { Effect, Fiber, Layer, Option, Stream } from 'effect';
import { afterAll, describe, expect, it } from 'vitest';
import { CliPlatform } from '@kestack/cli-platform/node';
import { FakeWorld } from '@kestack/kabuki/fake';
import { AssistantData } from '../contract/index.ts';
import type {
  AgentRecord,
  ChatRecord,
  MemoryRecord,
  Said,
  ScheduleRecord,
} from '../contract/index.ts';
import { assistantData } from '../fake/index.ts';
import { databaseAssistantDataLayer } from '../real/index.ts';

const AGENT: AgentRecord = {
  agentId: 'claude',
  list: 'all',
  provider: 'claude',
  name: 'Claude',
  home: 'claude',
  addedAt: 1,
  removedAt: null,
};

const CHAT: ChatRecord = {
  chatId: 'todos',
  list: 'all',
  title: 'My todos',
  agentId: 'claude',
  settings: { model: null, effort: null, speed: null },
  startedAt: 1,
  saidAt: 1,
  removedAt: null,
  prompts: [{ promptId: 'first', text: 'Hello', at: 1, due: null }],
  begun: null,
  session: null,
  problem: null,
};

const SCHEDULE: ScheduleRecord = {
  scheduleId: 'cleanup',
  list: 'all',
  chatId: 'todos',
  what: 'Clean up my todos',
  when: { _tag: 'Weekly', days: ['Monday'], time: '09:00' },
  isOn: true,
  nextAt: 9,
  addedAt: 1,
  removedAt: null,
};

const MEMORY: MemoryRecord = {
  memoryId: 'short',
  list: 'all',
  text: 'Always keep answers short.',
  addedAt: 1,
  removedAt: null,
};

const said = (prompt: string): Said => ({
  type: 'record',
  session: 'one',
  run: 'run-1',
  at: 1,
  harness: 'claude',
  version: null,
  data: { type: 'prompted', prompt, images: [] },
});

const keepsTheContract = (
  using: <A, E>(work: Effect.Effect<A, E, AssistantData>) => Promise<A>,
) => {
  it('keeps an agent, then what changed about it', () =>
    using(
      Effect.gen(function* () {
        const data = yield* AssistantData;
        expect(yield* data.agents).toEqual([]);
        yield* data.keepAgent(AGENT);
        yield* data.keepAgent({ ...AGENT, name: 'Claude work', removedAt: 4 });
        expect(yield* data.agents).toEqual([
          { ...AGENT, name: 'Claude work', removedAt: 4 },
        ]);
      }),
    ));

  it('keeps what a chat says in order, gives what comes after, and forgets it all', () =>
    using(
      Effect.gen(function* () {
        const { chats, keepChat, forgetChat, forgetMessages, say, messages } =
          yield* AssistantData;
        const texts = (after: string | null) =>
          messages('todos', after).pipe(
            Stream.map((found) =>
              found.map(
                ({
                  due,
                  message: {
                    id,
                    parts: [part],
                  },
                }) => ({
                  id,
                  due,
                  text: part?.type === 'prompt' ? part.text : '',
                }),
              ),
            ),
          );
        const now = (after: string | null) =>
          Effect.map(Stream.runHead(texts(after)), Option.getOrThrow);
        yield* keepChat(CHAT);
        yield* keepChat({ ...CHAT, prompts: [] });
        expect(yield* chats).toEqual([{ ...CHAT, prompts: [] }]);
        yield* Effect.forEach(['One', 'Two'], (text) =>
          say('todos', said(text), null),
        );
        yield* say('other', said('Elsewhere'), null);
        const all = yield* now(null);
        expect(all.map(({ text }) => text)).toEqual(['One', 'Two']);
        const after = all[1]?.id ?? '';
        expect((yield* now(all[0]?.id ?? '')).map(({ text }) => text)).toEqual([
          'Two',
        ]);
        const next = yield* texts(after).pipe(
          Stream.take(2),
          Stream.runCollect,
          Effect.forkChild,
        );
        yield* Effect.sleep('30 millis');
        yield* say('other', said('Elsewhere'), null);
        yield* say('todos', said('Three'), 7);
        expect((yield* Fiber.join(next)).flat()).toMatchObject([
          { text: 'Three', due: 7 },
        ]);
        yield* forgetMessages('todos');
        expect(yield* chats).toHaveLength(1);
        expect(yield* now(null)).toEqual([]);
        yield* say('todos', said('Four'), null);
        yield* forgetChat('todos');
        expect(yield* chats).toEqual([]);
        expect(yield* now(null)).toEqual([]);
      }),
    ));

  it('keeps a schedule and a memory, what changed about them, and forgets them', () =>
    using(
      Effect.gen(function* () {
        const data = yield* AssistantData;
        yield* data.keepSchedule(SCHEDULE);
        yield* data.keepSchedule({ ...SCHEDULE, isOn: false, nextAt: null });
        expect(yield* data.schedules).toEqual([
          { ...SCHEDULE, isOn: false, nextAt: null },
        ]);
        yield* data.forgetSchedule(SCHEDULE.scheduleId);
        expect(yield* data.schedules).toEqual([]);
        yield* data.keepMemory(MEMORY);
        yield* data.keepMemory({ ...MEMORY, removedAt: 5 });
        expect(yield* data.memories).toEqual([{ ...MEMORY, removedAt: 5 }]);
        yield* data.forgetMemory(MEMORY.memoryId);
        expect(yield* data.memories).toEqual([]);
      }),
    ));

  it('gives and forgets everything, however much there is', () =>
    using(
      Effect.gen(function* () {
        const { chats, keepChat, forgetChat, say, messages } =
          yield* AssistantData;
        const count = Effect.map(
          Stream.runHead(messages('chat-0', null)),
          (found) => Option.getOrThrow(found).length,
        );
        const many = Array.from({ length: 130 }, (_, index) => `chat-${index}`);
        yield* Effect.forEach(many, (chatId) => keepChat({ ...CHAT, chatId }));
        yield* Effect.forEach(many, (text) => say('chat-0', said(text), null));
        expect(yield* chats).toHaveLength(130);
        expect(yield* count).toBe(130);
        yield* Effect.forEach(many, forgetChat);
        expect(yield* chats).toEqual([]);
        expect(yield* count).toBe(0);
      }),
    ));
};

describe('real', () => {
  const folder = mkdtempSync(join(tmpdir(), 'assistant-data-'));
  afterAll(() => rmSync(folder, { recursive: true, force: true }));

  const opened = (file = 'connect.sqlite') =>
    databaseAssistantDataLayer(file).pipe(
      Layer.provide(
        CliPlatform.layer({ app: 'connect', environment: 'local', folder }),
      ),
    );
  const using = <A, E>(work: Effect.Effect<A, E, AssistantData>) =>
    Effect.runPromise(Effect.scoped(Effect.provide(work, opened())));

  keepsTheContract(using);

  it('still holds it once Connect starts again', () =>
    using(
      Effect.gen(function* () {
        expect(yield* (yield* AssistantData).agents).toHaveLength(1);
      }),
    ));

  it('forgets the agents Connect no longer runs, with their chats and schedules, once it starts again', async () => {
    const file = 'dropped.sqlite';
    const inFile = <A, E>(work: Effect.Effect<A, E, AssistantData>) =>
      Effect.runPromise(Effect.scoped(Effect.provide(work, opened(file))));
    const CODEX = { ...AGENT, agentId: 'codex', provider: 'codex' };
    await inFile(
      Effect.gen(function* () {
        const data = yield* AssistantData;
        yield* Effect.forEach([AGENT, CODEX], data.keepAgent);
        for (const chatId of ['todos', 'old']) {
          const agentId = chatId === 'old' ? 'codex' : 'claude';
          yield* data.keepChat({ ...CHAT, chatId, agentId });
          yield* data.say(chatId, said('Hello'), null);
          yield* data.keepSchedule({ ...SCHEDULE, scheduleId: chatId, chatId });
        }
      }),
    );
    await inFile(
      Effect.gen(function* () {
        const data = yield* AssistantData;
        expect(yield* data.agents).toEqual([AGENT]);
        expect((yield* data.chats).map(({ chatId }) => chatId)).toEqual([
          'todos',
        ]);
        expect((yield* data.schedules).map(({ chatId }) => chatId)).toEqual([
          'todos',
        ]);
        const left = (chatId: string) =>
          Effect.map(
            Stream.runHead(data.messages(chatId, null)),
            Option.getOrThrow,
          );
        expect(yield* left('old')).toEqual([]);
        expect(yield* left('todos')).toHaveLength(1);
      }),
    );
  });

  it('says why it could not keep something', () => {
    const file = join(folder, 'emptied.sqlite');
    return Effect.runPromise(
      Effect.gen(function* () {
        const { keepChat } = yield* AssistantData;
        const other = new DatabaseSync(file);
        for (const { name } of other
          .prepare("select name from sqlite_master where type = 'table'")
          .all())
          other.exec(`drop table "${name}"`);
        other.close();
        expect((yield* Effect.flip(keepChat(CHAT))).message).toMatch(
          /on this Computer: .*no such table/,
        );
      }).pipe(Effect.provide(opened('emptied.sqlite')), Effect.scoped),
    );
  });

  it('says why when its file cannot be read, and stops nothing else', () => {
    writeFileSync(join(folder, 'broken.sqlite'), 'not a database'.repeat(99));
    return Effect.runPromise(
      Effect.gen(function* () {
        const { agents } = yield* AssistantData;
        expect(yield* Effect.flip(agents)).toMatchObject({ _tag: 'NotKept' });
      }).pipe(Effect.provide(opened('broken.sqlite')), Effect.scoped),
    );
  });
});

describe('fake', () => {
  const world = FakeWorld.make([assistantData]);
  const using = <A, E>(work: Effect.Effect<A, E, AssistantData>) =>
    Effect.runPromise(Effect.scoped(Effect.provide(work, world.layer)));

  keepsTheContract(using);

  it('says why it keeps nothing while the disk is full', () =>
    using(
      Effect.gen(function* () {
        const data = yield* AssistantData;
        yield* world.control('assistantData', 'StopKeeping', {});
        expect(yield* Effect.flip(data.keepAgent(AGENT))).toMatchObject({
          message: 'The disk of this Computer is full',
        });
        yield* world.control('assistantData', 'KeepAgain', {});
        yield* data.keepAgent(AGENT);
      }),
    ));
});
