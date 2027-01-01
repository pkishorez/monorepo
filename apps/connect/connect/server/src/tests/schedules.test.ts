import { Effect, Option, Stream } from 'effect';
import { describe, expect, it } from 'vitest';
import type { Session } from '@kestack/ai-toolkit/projection';
import type {
  ChatAsk,
  ChatMessage,
} from '@kestack/connect-contracts/connect-server/for-connect-ui';
import type {
  ChatRecord,
  MemoryRecord,
  ScheduleRecord,
} from '../services/assistant-data/contract/index.ts';
import { connectOnFakeNet } from './connect.ts';
import type { Started } from './connect.ts';

const CHAT: ChatRecord = {
  chatId: 'errands',
  list: 'all',
  title: 'Errands',
  agentId: 'claude',
  settings: { model: null, effort: null, speed: null },
  without: [],
  startedAt: 1,
  saidAt: 1,
  removedAt: null,
  prompts: [],
  begun: null,
  session: null,
  problem: null,
};

const BEFORE: Session = {
  type: 'session',
  session: 'before',
  harness: 'claude',
  status: 'idle',
  queued: 0,
  questions: [],
  jobs: [],
};

const LONG_AGO = 60_000;

const MONDAY = new Date('2026-01-05T09:00').getTime();

const CLEANUP: ScheduleRecord = {
  scheduleId: 'cleanup',
  list: 'all',
  chatId: 'errands',
  what: 'Clean up my todos',
  when: { _tag: 'Weekly', days: ['Monday'], time: '09:00' },
  isOn: true,
  nextAt: LONG_AGO,
  addedAt: 1,
  removedAt: null,
};

const SHORT: MemoryRecord = {
  memoryId: 'short',
  list: 'all',
  text: 'Always keep answers short.',
  addedAt: 1,
  removedAt: null,
};

const MONDAYS = { days: ['Monday'], time: '09:00' };

const using = ({ ui }: Started) => {
  const first = <A, E>(
    all: Stream.Stream<A, E>,
    test: (one: A) => boolean = () => true,
  ) =>
    all.pipe(
      Stream.filter(test),
      Stream.runHead,
      Effect.map(Option.getOrThrow),
      Effect.timeout('3 seconds'),
    );
  const messages = (test: (all: ReadonlyArray<ChatMessage>) => boolean) =>
    first(
      ui['Chats.Messages']({ chatId: 'errands', after: null }).pipe(
        Stream.scan(
          (): ReadonlyArray<ChatMessage> => [],
          (before, more) => [...before, ...more],
        ),
      ),
      test,
    );
  return {
    first,
    messages,
    ended: (count: number) =>
      messages((all) => partsOf(all, 'end').length === count),
    say: (text: string) =>
      ui['Chats.Send']({ chatId: 'errands', promptId: text, text, files: [] }),
    use: (tool: string, args: object) =>
      ui['Chats.Send']({
        chatId: 'errands',
        promptId: crypto.randomUUID(),
        text: `Use ${tool} ${JSON.stringify(args)}`,
        files: [],
      }),
    schedules: (
      test?: (all: ReadonlyArray<{ readonly state: string }>) => boolean,
    ) => first(ui['Schedules.Watch'](), test),
    memories: (count: number) =>
      first(ui['Memories.Watch'](), (all) => all.length === count),
    asked: Effect.map(
      first(ui['Chats.Watch'](), ([chat]) => (chat?.asks.length ?? 0) > 0),
      ([chat]) => chat?.asks[0] as ChatAsk,
    ),
  };
};

const partsOf = (
  all: ReadonlyArray<ChatMessage>,
  type: ChatMessage['message']['parts'][number]['type'],
) =>
  all.flatMap(({ due, message: { session, parts } }) =>
    parts.flatMap((part) =>
      part.type === type
        ? [{ due, session, text: 'text' in part ? part.text : '' }]
        : [],
    ),
  );

const connect = (
  test: (
    started: Started & ReturnType<typeof using>,
  ) => Effect.Effect<unknown, unknown>,
  kept: Pick<
    Parameters<typeof connectOnFakeNet>[0],
    'chats' | 'memories' | 'schedules' | 'startsAt'
  > = {},
) =>
  Effect.runPromise(
    connectOnFakeNet({ apps: [], chats: [CHAT], ...kept }, (started) =>
      test({ ...started, ...using(started) }),
    ),
  );

describe('a schedule', () => {
  it('missed while Connect was off runs once, in its chat, and waits for the next time', () =>
    connect(
      ({ ended, schedules }) =>
        Effect.gen(function* () {
          const all = yield* ended(1);
          expect(partsOf(all, 'prompt')).toMatchObject([
            { text: 'Clean up my todos', due: LONG_AGO },
          ]);
          yield* schedules(([one]) => one?.state === 'On');
          yield* Effect.sleep('200 millis');
          expect(partsOf(yield* ended(1), 'prompt')).toHaveLength(1);
        }),
      { schedules: [CLEANUP] },
    ));

  it('missed along with another never cuts it short', () =>
    connect(
      ({ ended }) =>
        Effect.gen(function* () {
          const all = yield* ended(2);
          expect(partsOf(all, 'prompt').map(({ text }) => text)).toEqual([
            'Clean up my todos',
            'Read the news',
          ]);
          expect(partsOf(all, 'text').map(({ text }) => text)).toEqual([
            'You said: Clean up my todos',
            'You said: Read the news',
          ]);
        }),
      {
        schedules: [
          CLEANUP,
          {
            ...CLEANUP,
            scheduleId: 'news',
            what: 'Read the news',
            nextAt: LONG_AGO + 1,
            addedAt: 2,
          },
        ],
      },
    ));

  it('handed over just before Connect crashed does not run twice', () =>
    connect(
      ({ ended }) =>
        Effect.gen(function* () {
          yield* ended(1);
          yield* Effect.sleep('200 millis');
          expect(partsOf(yield* ended(1), 'prompt')).toHaveLength(1);
        }),
      {
        schedules: [CLEANUP],
        chats: [
          {
            ...CHAT,
            prompts: [
              {
                promptId: `cleanup@${LONG_AGO}`,
                text: 'Clean up my todos',
                files: [],
                at: LONG_AGO,
                due: LONG_AGO,
              },
            ],
          },
        ],
      },
    ));

  it('starts its agent fresh, and what the User says next goes on from there', () =>
    connect(
      ({ ended, say }) =>
        Effect.gen(function* () {
          const [run] = partsOf(yield* ended(1), 'prompt');
          expect(run?.session).not.toBe('before');
          yield* say('More');
          const [, more] = partsOf(yield* ended(2), 'prompt');
          expect(more).toMatchObject({ due: null, session: run?.session });
        }),
      {
        schedules: [CLEANUP],
        chats: [{ ...CHAT, session: BEFORE }],
      },
    ));

  it('comes at its time here after the Computer moved to another time zone', () =>
    connect(
      ({ ended }) =>
        Effect.gen(function* () {
          expect(partsOf(yield* ended(1), 'prompt')).toMatchObject([
            { due: MONDAY },
          ]);
        }),
      {
        schedules: [{ ...CLEANUP, nextAt: MONDAY + 5 * 60 * 60 * 1000 }],
        startsAt: MONDAY - 500,
      },
    ));

  it('waits until its chat rests', () =>
    connect(
      ({ ended, say, pressAgents, messages, first, ui }) =>
        Effect.gen(function* () {
          yield* pressAgents('HoldReplies');
          yield* say('Hello');
          yield* first(ui['Chats.Watch'](), ([chat]) =>
            Boolean(chat?.prompts.some(({ due }) => due !== null)),
          );
          yield* Effect.sleep('100 millis');
          const held = yield* messages((all) => all.length > 0);
          expect(partsOf(held, 'prompt').map(({ text }) => text)).toEqual([
            'Hello',
          ]);
          yield* pressAgents('LetRepliesGo');
          expect(
            partsOf(yield* ended(2), 'prompt').map(({ text }) => text),
          ).toEqual(['Hello', 'Clean up my todos']);
        }),
      { schedules: [{ ...CLEANUP, nextAt: MONDAY }], startsAt: MONDAY - 500 },
    ));

  it('goes on after its chat was removed, in a new chat that it then stays in', () =>
    connect(
      ({ ui, schedules, first }) =>
        Effect.gen(function* () {
          yield* ui['Chats.Remove']({ chatId: 'errands' });
          const [chat] = yield* first(
            ui['Chats.Watch'](),
            ([one]) => one !== undefined && one.chatId !== 'errands',
          );
          expect(chat).toMatchObject({
            title: 'Clean up my todos',
            agentId: 'claude',
          });
          const all = yield* first(
            ui['Chats.Messages']({ chatId: chat?.chatId ?? '', after: null }),
            (found) => partsOf(found, 'prompt').length > 0,
          );
          expect(partsOf(all, 'prompt')).toMatchObject([
            { text: 'Clean up my todos', due: MONDAY },
          ]);
          yield* first(
            ui['Schedules.Watch'](),
            ([one]) => one?.chatId === chat?.chatId,
          );
          expect(yield* schedules()).toHaveLength(1);
        }),
      {
        chats: [CHAT],
        schedules: [{ ...CLEANUP, nextAt: MONDAY }],
        startsAt: MONDAY - 500,
      },
    ));

  it('goes on after Connect started again without its chat', () =>
    connect(
      ({ ui, first, schedules }) =>
        Effect.gen(function* () {
          expect(yield* schedules()).toHaveLength(1);
          const [chat] = yield* first(
            ui['Chats.Watch'](),
            (all) => all.length > 0,
          );
          expect(chat?.chatId).toBe(`cleanup@${LONG_AGO}`);
        }),
      { schedules: [CLEANUP], chats: [{ ...CHAT, removedAt: 5 }] },
    ));

  it('removed while its run waits in the chat does nothing more', () =>
    connect(
      ({ ui, ended, say, pressAgents, first }) =>
        Effect.gen(function* () {
          const seen = (isWaiting: boolean) =>
            first(
              ui['Chats.Watch'](),
              ([chat]) =>
                chat?.prompts.some(({ due }) => due !== null) === isWaiting,
            );
          yield* pressAgents('HoldReplies');
          yield* say('Hello');
          yield* seen(true);
          yield* ui['Schedules.Remove']({ scheduleId: 'cleanup' });
          yield* seen(false);
          yield* pressAgents('LetRepliesGo');
          yield* ended(1);
          yield* say('More');
          expect(
            partsOf(yield* ended(2), 'prompt').map(({ text }) => text),
          ).toEqual(['Hello', 'More']);
        }),
      { schedules: [{ ...CLEANUP, nextAt: MONDAY }], startsAt: MONDAY - 500 },
    ));

  it('is changed, paused, removed and brought back from Connect UI', () =>
    connect(
      ({ ui, schedules }) =>
        Effect.gen(function* () {
          const one = { scheduleId: 'cleanup' };
          yield* ui['Schedules.Change']({ ...one, change: { isOn: true } });
          yield* schedules(([now]) => now?.state === 'On');
          const past = { _tag: 'Once', day: '2020-01-06', time: '09:00' };
          expect(
            yield* Effect.flip(
              ui['Schedules.Change']({
                ...one,
                change: { when: past as ScheduleRecord['when'] },
              }),
            ),
          ).toMatchObject({ why: 'That time has passed. Choose another.' });
          yield* ui['Schedules.Remove'](one);
          yield* ui['Schedules.Remove'](one);
          yield* schedules((all) => all.length === 0);
          yield* ui['Schedules.Restore'](one);
          yield* schedules((all) => all.length === 1);
        }),
      { schedules: [{ ...CLEANUP, isOn: false, nextAt: null }] },
    ));

  it('is refused, with why, while the disk is full', () =>
    connect(
      ({ ui, pressData, schedules }) =>
        Effect.gen(function* () {
          yield* schedules();
          yield* pressData('StopKeeping');
          expect(
            yield* Effect.flip(
              ui['Schedules.Change']({
                scheduleId: 'cleanup',
                change: { isOn: true },
              }),
            ),
          ).toMatchObject({ why: 'The disk of this Computer is full' });
          expect(yield* schedules()).toMatchObject([{ state: 'Paused' }]);
        }),
      { schedules: [{ ...CLEANUP, isOn: false, nextAt: null }] },
    ));
});

describe('the own tools of an agent', () => {
  const answers = (all: ReadonlyArray<ChatMessage>) =>
    partsOf(all, 'text').map(({ text }) => text);

  it('schedule only after a yes, at the time the User changed it to', () =>
    connect(({ ui, use, asked, ended, schedules }) =>
      Effect.gen(function* () {
        yield* use('schedule', { what: 'Water the plants', ...MONDAYS });
        const ask = yield* asked;
        expect(ask).toMatchObject({
          _tag: 'Schedule',
          what: 'Water the plants',
        });
        const decide = (isYes: boolean, day: string | null) =>
          ui['Chats.Decide']({
            chatId: 'errands',
            askId: ask.askId,
            isYes,
            when: day === null ? null : { _tag: 'Once', day, time: '10:00' },
          });
        expect(yield* Effect.flip(decide(true, '2020-01-06'))).toMatchObject({
          why: 'That time has passed. Choose another.',
        });
        yield* decide(true, '2099-01-05');
        yield* ended(1);
        expect(yield* schedules()).toMatchObject([
          { when: { _tag: 'Once', day: '2099-01-05' } },
        ]);
        yield* use('schedule', { what: 'Read the news', ...MONDAYS });
        const { askId } = yield* asked;
        yield* ui['Chats.Decide']({
          chatId: 'errands',
          askId,
          isYes: false,
          when: null,
        });
        expect(answers(yield* ended(2)).at(-1)).toContain('The User said no');
        expect(yield* schedules()).toHaveLength(1);
      }),
    ));

  it('refuse a time that is none, or two', () =>
    connect(({ use, ended }) =>
      Effect.gen(function* () {
        const bad = [
          { what: 'A', time: '09:00' },
          { what: 'A', day: '2099-01-05', ...MONDAYS },
          { what: 'A', day: '2020-01-05', time: '09:00' },
          { what: 'A', day: '2099-01-05', time: '9' },
          { what: '  ', ...MONDAYS },
          { what: 'A'.repeat(1001), ...MONDAYS },
        ];
        for (const [index, args] of bad.entries()) {
          yield* use('schedule', args);
          yield* ended(index + 1);
        }
        const said = answers(yield* ended(bad.length)).filter(Boolean);
        expect(said[0]).toContain('either day');
        expect(said[1]).toContain('either day');
        expect(said[2]).toContain('has passed');
        expect(said).toHaveLength(bad.length);
      }),
    ));

  it('list, change, pause and remove what is scheduled', () =>
    connect(
      ({ use, ended, schedules }) =>
        Effect.gen(function* () {
          const one = { scheduleId: 'cleanup' };
          yield* use('schedules', {});
          expect(answers(yield* ended(1)).at(-1)).toContain('"state":"Paused"');
          yield* use('reschedule', { ...one, time: '07:30', isOn: true });
          expect(answers(yield* ended(2)).at(-1)).toContain(
            'Every Monday at 07:30',
          );
          expect(yield* schedules()).toMatchObject([
            { state: 'On', when: { days: ['Monday'], time: '07:30' } },
          ]);
          yield* use('unschedule', one);
          yield* ended(3);
          expect(yield* schedules()).toEqual([]);
          yield* use('unschedule', one);
          expect(answers(yield* ended(4)).at(-1)).toContain(
            'not scheduled any more',
          );
        }),
      { schedules: [{ ...CLEANUP, isOn: false, nextAt: null }] },
    ));

  it('remember for the next chat, and forget', () =>
    connect(
      ({ ui, use, say, ended, memories }) =>
        Effect.gen(function* () {
          yield* memories(1);
          yield* use('remember', { text: 'Use kilometres.' });
          yield* ended(1);
          const [newest] = yield* memories(2);
          yield* say('What do you remember?');
          expect(answers(yield* ended(2)).at(-1)).toBe(
            `${SHORT.text} Use kilometres.`,
          );
          yield* ui['Memories.Forget']({ memoryId: newest?.memoryId ?? '' });
          yield* memories(1);
          yield* ui['Memories.Restore']({ memoryId: newest?.memoryId ?? '' });
          yield* memories(2);
          yield* use('forget', { memoryId: 'short' });
          expect(answers(yield* ended(3)).at(-1)).toContain(SHORT.text);
          expect(yield* memories(1)).toMatchObject([
            { text: 'Use kilometres.' },
          ]);
        }),
      { memories: [SHORT] },
    ));
});
