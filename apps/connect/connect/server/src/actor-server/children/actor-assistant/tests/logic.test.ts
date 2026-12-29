import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import type { Session } from '@kestack/ai-toolkit/projection';
import type {
  ChatAsk,
  When,
} from '@kestack/connect-contracts/connect-server/for-connect-ui';
import { Story } from '@kestack/kabuki/fake';
import type { Steps } from '@kestack/kabuki/fake/types';
import { Assistant } from '../index.ts';
import type { Chat } from '../shape.ts';
import {
  awakeChats,
  findAsk,
  keptPrompts,
  seenChats,
  titleFor,
} from '../shared/index.ts';

const CHAT: Chat = {
  chatId: 'todos',
  list: 'all',
  title: 'My todos',
  agentId: 'claude',
  startedAt: 1,
  saidAt: 1,
  removedAt: null,
  prompts: [],
  begun: null,
  session: null,
  problem: null,
  without: [],
};

const FIRST = { promptId: 'first', text: 'Hello', at: 1, due: null };
const SECOND = { promptId: 'second', text: 'Again', at: 5, due: null };

const session = (status: Session['status']): Session => ({
  type: 'session',
  session: 'one',
  harness: 'claude',
  status,
  queued: 0,
  questions: [],
  jobs: [],
});

const OPTIONS = {
  input: { connect: 'http://connect.test' },
  props: { computers: [] },
};

const USE: ChatAsk = { _tag: 'Use', askId: 'use todos', app: 'todos' };

const DELETE: ChatAsk = {
  _tag: 'Delete',
  askId: 'delete',
  app: 'todos',
  computer: null,
  question: 'Delete 3 todos?',
};

const MONDAYS: When = { _tag: 'Weekly', days: ['Monday'], time: '09:00' };

const PLAN: ChatAsk = {
  _tag: 'Schedule',
  askId: 'plan',
  what: 'Clean up my todos',
  when: MONDAYS,
  first: 'Monday 5 January, 09:00',
};

const leave = (ask: ChatAsk, call = 'one') =>
  ({ _tag: 'LeaveAsked', asked: { chatId: 'todos', ask }, call }) as const;

const drop = ({ askId }: ChatAsk, call = 'one') =>
  ({ _tag: 'CallDropped', chatId: 'todos', askId, call }) as const;

const decide = ({ askId }: ChatAsk, isYes: boolean, when: When | null = null) =>
  ({ _tag: 'Decided', chatId: 'todos', askId, isYes, when }) as const;

const found = ({ model }: Steps<typeof Assistant>, { askId }: ChatAsk) =>
  findAsk(model, { chatId: 'todos', askId });

const asksSeen = (s: Steps<typeof Assistant>) =>
  seenChats(s.model)[0]?.asks.map(({ askId }) => askId);

const story = (play: (s: Steps<typeof Assistant>) => void) =>
  Effect.runPromise(
    Effect.scoped(Effect.map(Story.make(Assistant, OPTIONS), play)),
  );

const recovered = (
  s: Steps<typeof Assistant>,
  chats: ReadonlyArray<Chat> = [CHAT],
) => s.resolve('recover', { _tag: 'Recovered', chats });

const kept = (s: Steps<typeof Assistant>, turn: number, chatId = 'todos') =>
  s.resolve('keep', `${chatId}#${turn}`, { _tag: 'Kept', chatId, turn });

const notKept = (s: Steps<typeof Assistant>, turn: number, chatId = 'todos') =>
  s.resolve('keep', `${chatId}#${turn}`, {
    _tag: 'NotKept',
    chatId,
    turn,
    why: 'full',
  });

const only = (s: Steps<typeof Assistant>) => {
  const [chat = CHAT] = s.model.chats;
  return chat;
};

const awake = (s: Steps<typeof Assistant>) =>
  awakeChats(s.model).map(({ chatId }) => chatId);

describe('titleFor', () => {
  it('takes the first line, cut where it gets long', () => {
    expect(titleFor('  Buy milk\nand bread')).toBe('Buy milk');
    expect(titleFor('a'.repeat(80))).toHaveLength(60);
  });
});

describe('Recovering', () => {
  it('wakes only the chats with something left to do', () =>
    story((s) => {
      recovered(s, [
        CHAT,
        { ...CHAT, chatId: 'asked', prompts: [FIRST] },
        { ...CHAT, chatId: 'working', session: session('working') },
        { ...CHAT, chatId: 'idle', session: session('idle') },
      ]);
      expect(s.state._tag).toBe('Ready');
      expect(awake(s)).toEqual(['asked', 'working']);
    }));
});

describe('Ready', () => {
  it('hands a prompt to its agent only once it is kept', () =>
    story((s) => {
      recovered(s, []).send({
        _tag: 'StartAsked',
        chat: { ...CHAT, prompts: [FIRST] },
      });
      expect(awake(s)).toEqual([]);
      expect(seenChats(s.model)).toEqual([]);
      kept(s, 1);
      expect(seenChats(s.model)[0]?.status).toBe('Working');
      expect(awake(s)).toEqual(['todos']);
      s.send({ _tag: 'SendAsked', chatId: 'todos', prompt: SECOND });
      expect(keptPrompts(s.model, only(s))).toEqual([FIRST]);
      kept(s, 2);
      expect(keptPrompts(s.model, only(s))).toEqual([FIRST, SECOND]);
    }));

  it('goes on showing a prompt just begun, so it never goes before its message is there', () =>
    story((s) => {
      recovered(s, [{ ...CHAT, prompts: [FIRST] }]).send({
        _tag: 'SendAsked',
        chatId: 'todos',
        prompt: SECOND,
      });
      kept(s, 1);
      s.send({ _tag: 'PromptBegun', chatId: 'todos', promptId: 'first' });
      expect(only(s).prompts).toEqual([SECOND]);
      expect(seenChats(s.model)[0]?.prompts).toEqual([FIRST, SECOND]);
      s.send({ _tag: 'PromptBegun', chatId: 'todos', promptId: 'second' });
      expect(seenChats(s.model)[0]).toMatchObject({
        prompts: [SECOND],
        status: 'Resting',
      });
    }));

  it('takes back what could not be kept, and nothing that happened meanwhile', () =>
    story((s) => {
      recovered(s, [{ ...CHAT, prompts: [FIRST] }])
        .send({ _tag: 'SendAsked', chatId: 'todos', prompt: SECOND })
        .send({ _tag: 'PromptBegun', chatId: 'todos', promptId: 'first' })
        .send({
          _tag: 'SessionChanged',
          chatId: 'todos',
          session: session('working'),
          at: 6,
        });
      notKept(s, 3);
      expect(only(s)).toMatchObject({
        prompts: [],
        session: { status: 'working' },
      });
      expect(s.model.refused).toEqual({ todos: 'full' });
    }));

  it('forgets a new chat that could not be kept', () =>
    story((s) => {
      recovered(s, []).send({ _tag: 'StartAsked', chat: CHAT });
      notKept(s, 1);
      expect(s.model.chats).toEqual([]);
    }));

  it('keeps the last three awake, and every one still at work', () =>
    story((s) => {
      recovered(
        s,
        ['a', 'b', 'c', 'd', 'e'].map((chatId) => ({ ...CHAT, chatId })),
      );
      ['a', 'b', 'c', 'd', 'e'].forEach((chatId, at) => {
        s.send({ _tag: 'SendAsked', chatId, prompt: FIRST });
        kept(s, at * 2 + 1, chatId);
        s.send({ _tag: 'PromptBegun', chatId, promptId: 'first' });
        kept(s, at * 2 + 2, chatId);
      });
      expect(awake(s)).toEqual(['c', 'd', 'e']);
      s.send({
        _tag: 'SessionChanged',
        chatId: 'a',
        session: session('working'),
        at: 9,
      });
      expect(awake(s)).toEqual(['a', 'c', 'd', 'e']);
    }));

  it('says it waits, works or rests, and moves up once it is done', () =>
    story((s) => {
      recovered(s);
      const heard = (status: Session['status'], at: number) => {
        s.send({
          _tag: 'SessionChanged',
          chatId: 'todos',
          session: session(status),
          at,
        });
        return seenChats(s.model)[0];
      };
      expect(heard('working', 5)).toMatchObject({
        status: 'Working',
        saidAt: 1,
      });
      expect(heard('waiting', 6)).toMatchObject({ status: 'Waiting' });
      expect(heard('idle', 9)).toMatchObject({ status: 'Resting', saidAt: 9 });
    }));

  it('drops what was asked when the chat broke, until the next prompt', () =>
    story((s) => {
      recovered(s, [{ ...CHAT, prompts: [FIRST] }]).send({
        _tag: 'ChatBroke',
        chatId: 'todos',
        why: 'full',
      });
      expect(only(s)).toMatchObject({ prompts: [], problem: 'full' });
      s.send({ _tag: 'SendAsked', chatId: 'todos', prompt: SECOND });
      expect(only(s).problem).toBeNull();
    }));

  it('puts its agent to sleep when it is removed, and shows it again once back', () =>
    story((s) => {
      recovered(s, [{ ...CHAT, session: session('working') }]).send({
        _tag: 'RemoveAsked',
        chatId: 'todos',
        at: 5,
      });
      expect(awake(s)).toEqual([]);
      kept(s, 1);
      expect(seenChats(s.model)).toEqual([]);
      s.send({ _tag: 'RestoreAsked', chatId: 'todos' });
      expect(awake(s)).toEqual(['todos']);
      kept(s, 2);
      expect(seenChats(s.model)).toHaveLength(1);
    }));

  it('does a run of a removed chat in a new one, with its agent and Apps, once', () =>
    story((s) => {
      const run = { ...SECOND, promptId: 'cleanup@5', due: 5 };
      const due = { _tag: 'RunDue', chatId: 'todos', prompt: run } as const;
      recovered(s, [
        { ...CHAT, agentId: 'codex', without: ['videos'], removedAt: 4 },
      ]).send(due);
      kept(s, 1, 'cleanup@5');
      expect(seenChats(s.model)).toMatchObject([
        {
          chatId: 'cleanup@5',
          title: 'Again',
          agentId: 'codex',
          without: ['videos'],
          prompts: [run],
        },
      ]);
      s.send({ _tag: 'RemoveAsked', chatId: 'cleanup@5', at: 6 });
      s.send(due);
      expect(s.model.chats).toHaveLength(2);
      kept(s, 2, 'cleanup@5');
      expect(seenChats(s.model)).toEqual([]);
    }));

  it('shows a change only once it is kept', () =>
    story((s) => {
      recovered(s).send({
        _tag: 'RenameAsked',
        chatId: 'todos',
        title: 'Errands',
      });
      expect(seenChats(s.model)[0]?.title).toBe('My todos');
      kept(s, 1);
      expect(seenChats(s.model)[0]?.title).toBe('Errands');
    }));
});

describe('What it asks the User first', () => {
  const working = { ...CHAT, session: session('working'), without: ['todos'] };

  it('lets a chat use an App from the moment the User allows it', () =>
    story((s) => {
      recovered(s, [working]).send(leave(USE));
      expect(seenChats(s.model)[0]).toMatchObject({
        status: 'Waiting',
        asks: [{ askId: 'use todos' }],
      });
      s.send(decide(USE, true));
      kept(s, 1);
      expect(found(s, USE)?.answer).toBe(true);
      expect(seenChats(s.model)[0]).toMatchObject({
        status: 'Working',
        without: [],
        asks: [],
      });
    }));

  it('takes the switch of an App as the answer, and asks again once it is off', () =>
    story((s) => {
      const use = (isOn: boolean) =>
        s.send({ _tag: 'UseAsked', chatId: 'todos', app: 'todos', isOn });
      recovered(s, [working]).send(leave(USE));
      use(true);
      expect(found(s, USE)?.answer).toBe(true);
      use(false);
      expect(found(s, USE)).toBeUndefined();
      expect(only(s).without).toEqual(['todos']);
    }));

  it('asks the same question once, and keeps the answer until the chat rests', () =>
    story((s) => {
      recovered(s, [working]).send(leave(DELETE));
      s.send(decide(DELETE, false));
      s.send(leave(DELETE));
      expect(found(s, DELETE)?.answer).toBe(false);
      expect(asksSeen(s)).toEqual([]);
      s.send(decide(DELETE, true));
      expect(found(s, DELETE)?.answer).toBe(false);
      s.send({
        _tag: 'SessionChanged',
        chatId: 'todos',
        session: session('idle'),
        at: 5,
      });
      expect(found(s, DELETE)).toBeUndefined();
    }));

  it('forgets an answer when the next message begins, and not a question still open', () =>
    story((s) => {
      recovered(s, [{ ...working, prompts: [SECOND] }]);
      s.send(leave(USE));
      s.send(decide(USE, true));
      s.send(leave(DELETE));
      s.send({ _tag: 'PromptBegun', chatId: 'todos', promptId: 'second' });
      expect(s.model.asks).toMatchObject([{ ask: DELETE }]);
    }));

  it('takes an ask away with the last call that waits for it', () =>
    story((s) => {
      recovered(s, [working]).send(leave(DELETE, 'one'));
      s.send(leave(DELETE, 'two'));
      s.send(drop(DELETE, 'one'));
      expect(asksSeen(s)).toEqual(['delete']);
      s.send(drop(DELETE, 'two'));
      expect(asksSeen(s)).toEqual([]);
      s.send(decide(DELETE, true));
      s.send(leave(DELETE, 'three'));
      expect(found(s, DELETE)?.answer).toBeNull();
    }));

  it('keeps an answer when its call is dropped after it', () =>
    story((s) => {
      recovered(s, [working]).send(leave(DELETE));
      s.send(decide(DELETE, false));
      s.send(drop(DELETE));
      expect(found(s, DELETE)?.answer).toBe(false);
    }));

  it('takes the time the User changed it to as the answer', () =>
    story((s) => {
      const later: When = { ...MONDAYS, time: '10:00' };
      recovered(s, [working]).send(leave(PLAN));
      s.send(decide(PLAN, true, later));
      expect(found(s, PLAN)).toMatchObject({
        answer: true,
        ask: { when: later },
      });
    }));

  it('asks nothing for a chat at rest', () =>
    story((s) => {
      recovered(s, [{ ...working, session: session('idle') }]);
      s.send(leave(DELETE));
      expect(s.model.asks).toEqual([]);
      expect(seenChats(s.model)[0]?.status).toBe('Resting');
    }));

  it('forgets that an App is allowed when that could not be kept', () =>
    story((s) => {
      recovered(s, [working]).send(leave(USE));
      s.send(decide(USE, true));
      notKept(s, 1);
      expect(found(s, USE)).toBeUndefined();
      expect(only(s).without).toEqual(['todos']);
    }));

  it('asks nothing more for a chat that broke or was removed', () =>
    story((s) => {
      recovered(s, [working]).send(leave(DELETE));
      s.send({ _tag: 'ChatBroke', chatId: 'todos', why: 'full' });
      expect(s.model.asks).toEqual([]);
      s.send(leave(DELETE));
      s.send({ _tag: 'RemoveAsked', chatId: 'todos', at: 5 });
      expect(s.model.asks).toEqual([]);
    }));
});

describe('every order of events', () => {
  it('keeps its rules in every Story, which never ends, as each change is another turn', () => {
    Story.explore(Assistant, OPTIONS, {
      invariant: ({ state, model }) => {
        if (state._tag === 'Recovering') return;
        const ids = model.chats.map(({ chatId }) => chatId);
        expect(new Set(ids).size).toBe(ids.length);
        const asks = model.asks.map((ask) => `${ask.chatId} ${ask.ask.askId}`);
        expect(new Set(asks).size).toBe(asks.length);
        expect(model.latest.length).toBeLessThanOrEqual(3);
        for (const chat of awakeChats(model)) {
          expect(chat.removedAt).toBeNull();
          for (const prompt of keptPrompts(model, chat))
            expect(chat.prompts).toContain(prompt);
        }
      },
      workers: {
        recover: [{ _tag: 'Recovered', chats: [CHAT] }],
        keep: (key = '') => {
          const [chatId = '', turn = ''] = key.split('#');
          return [
            { _tag: 'Kept', chatId, turn: Number(turn) },
            { _tag: 'NotKept', chatId, turn: Number(turn), why: 'full' },
          ];
        },
      },
      messages: [
        {
          _tag: 'StartAsked',
          chat: { ...CHAT, chatId: 'videos', prompts: [FIRST] },
        },
        { _tag: 'SendAsked', chatId: 'todos', prompt: SECOND },
        { _tag: 'PromptBegun', chatId: 'todos', promptId: 'second' },
        { _tag: 'RunDue', chatId: 'todos', prompt: { ...SECOND, due: 5 } },
        { _tag: 'RemoveAsked', chatId: 'todos', at: 5 },
        { _tag: 'RestoreAsked', chatId: 'todos' },
        leave(USE),
        drop(USE),
        decide(USE, true),
      ],
      depth: 4,
    });
  });
});
