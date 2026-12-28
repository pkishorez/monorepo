import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import type { Session } from '@kestack/ai-toolkit/projection';
import { Story } from '@kestack/kabuki/fake';
import type { Steps } from '@kestack/kabuki/fake/types';
import { Assistant } from '../index.ts';
import type { Chat } from '../shape.ts';
import {
  awakeChats,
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
};

const FIRST = { promptId: 'first', text: 'Hello', at: 1 };
const SECOND = { promptId: 'second', text: 'Again', at: 5 };

const session = (status: Session['status']): Session => ({
  type: 'session',
  session: 'one',
  harness: 'claude',
  status,
  queued: 0,
  questions: [],
  jobs: [],
});

const story = (play: (s: Steps<typeof Assistant>) => void) =>
  Effect.runPromise(Effect.scoped(Effect.map(Story.make(Assistant, {}), play)));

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

describe('every order of events', () => {
  it('keeps its rules in every Story, which never ends, as each change is another turn', () => {
    Story.explore(
      Assistant,
      {},
      {
        invariant: ({ state, model }) => {
          if (state._tag === 'Recovering') return;
          const ids = model.chats.map(({ chatId }) => chatId);
          expect(new Set(ids).size).toBe(ids.length);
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
          { _tag: 'RemoveAsked', chatId: 'todos', at: 5 },
          { _tag: 'RestoreAsked', chatId: 'todos' },
        ],
        depth: 4,
      },
    );
  });
});
