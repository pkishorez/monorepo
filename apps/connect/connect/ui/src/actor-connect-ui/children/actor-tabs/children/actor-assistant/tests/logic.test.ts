import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import type { ChatSeen } from '../../../../../../replica/index.ts';
import type { Connection } from '../../../../../shared/index.ts';
import { Assistant } from '../index.ts';
import {
  chatLine,
  chatsFinished,
  chatsListed,
  removedLine,
  removedWithout,
} from '../shared/index.ts';

const props = (chatId: string | null, link: Connection['link'] = 'Online') => {
  const computer = {
    computerId: 'ada-mini',
    name: 'Ada-Mini',
    status: {
      _tag: 'Online' as const,
      address: 'https://ada-mini.test',
      key: 'one',
    },
    serverSha256: 'connect-1',
    problem: null,
    lastHeardAt: '2026-01-01T00:00:00.000Z',
    apps: [],
  };
  return {
    account: { id: 'ada', email: 'ada@kestack.test', name: 'Ada', image: null },
    connections: {
      connectServer: 'connect-1',
      computers: { 'ada-mini': { link, seen: { apps: [], leftBehind: [] } } },
    },
    computer,
    computers: [computer],
    apps: [],
    isPrimary: true,
    inArchive: false,
    chatId,
    agents: [],
    sending: null,
    justClosed: null,
  };
};

const CHOSEN = {
  _tag: 'Claude',
  model: 'opus',
  effort: 'max',
  speed: 'fast',
} as const;

const CHAT = {
  chatId: 'a-chat',
  title: 'My list',
  agentId: 'claude',
  saidAt: 1,
  isArchived: false,
  status: 'Resting' as const,
  jobs: 0,
  problem: null,
  prompts: [],
  settings: CHOSEN,
  without: [],
  asks: [],
};

const REMOVED = {
  _tag: 'Chats',
  chats: [{ chatId: 'a-chat', title: 'My list' }],
} as const;

const SHORT = {
  memoryId: 'short',
  text: 'Keep answers short',
} as const;

const place = (chatId: string | null) =>
  ({
    _tag: 'Went',
    to: {
      _tag: 'Assistant',
      computerId: 'ada-mini',
      chatId,
      drawer: null,
    },
  }) as const;

describe('Assistant', () => {
  it('says why something was refused, until the User goes on', () => {
    const s = Story.start(Assistant, { props: props(null) });
    s.send({ _tag: 'Refused', why: 'No room' });
    expect(s.model.refused).toBe('No room');
    s.send(place('another')).emitted(place('another'));
    expect(s.model.refused).toBeNull();
  });

  it.each([
    ['chat', REMOVED, 'a-chat', 'UnarchiveChat.run'],
    ['memory', { _tag: 'Memory', memory: SHORT }, 'short', 'RestoreMemory.run'],
  ] as const)(
    'offers to undo a %s only while it is removed, also when Undo fails',
    (_, removed, id, restores) => {
      const s = Story.start(Assistant, { props: props(null) });
      s.send({ _tag: 'NotRestored', removed, why: 'No room' });
      expect(s.model).toMatchObject({ refused: 'No room', removed });
      s.send({ _tag: 'NotRemoved', id: 'another', why: 'No room' });
      expect(s.model.removed).toEqual(removed);
      s.send({ _tag: 'UndoAsked' });
      expect(s.model).toMatchObject({ refused: null, removed: null });
      s.expectRunning(restores);
      s.send({ _tag: 'NotRestored', removed, why: 'No room' });
      s.send({ _tag: 'NotRemoved', id, why: 'Not now' });
      expect(s.model).toMatchObject({ refused: 'Not now', removed: null });
    },
  );

  it('still offers to undo back at the list, and not in another chat or Computer', () => {
    const s = Story.start(Assistant, { props: props('a-chat') });
    const goes = (chatId: string | null) => {
      s.send({ _tag: 'NotRestored', removed: REMOVED, why: 'No room' });
      s.send(place(chatId)).emitted(place(chatId));
      return s.model.removed;
    };
    expect(goes(null)).toEqual(REMOVED);
    expect(s.model.refused).toBeNull();
    expect(goes('another')).toBeNull();
    s.send({ _tag: 'NotRestored', removed: REMOVED, why: 'No room' });
    const archive = {
      _tag: 'Went',
      to: { ...place(null).to, inArchive: true },
    } as const;
    s.send(archive).emitted(archive);
    expect(s.model.removed).toBeNull();
    s.send({ _tag: 'NotRestored', removed: REMOVED, why: 'No room' });
    const away = {
      _tag: 'Went',
      to: {
        _tag: 'Assistant',
        computerId: 'other',
        chatId: null,
        drawer: null,
      },
    } as const;
    s.send(away).emitted(away);
    expect(s.model.removed).toBeNull();
  });

  it('offers to undo each chat again that could not be brought back', () => {
    const s = Story.start(Assistant, { props: props(null) });
    const chats = ['one', 'two'].map((chatId) => ({ chatId, title: chatId }));
    for (const chat of chats)
      s.send({
        _tag: 'NotRestored',
        removed: { _tag: 'Chats', chats: [chat] },
        why: 'No room',
      });
    expect(s.model.removed).toEqual({ _tag: 'Chats', chats });
  });

  it('undoes also while its Computer is away, when the open chat asks', () => {
    const s = Story.start(Assistant, { props: props('a-chat', 'Unreached') });
    s.send({ _tag: 'NotRestored', removed: REMOVED, why: 'No room' });
    s.childEmit('chat', 'a-chat', { _tag: 'Undone' });
    s.expectRunning('UnarchiveChat.run');
  });
});

describe('what was removed', () => {
  it('is said by its name', () => {
    expect(removedLine(REMOVED)).toBe('“My list” is archived.');
    expect(removedLine({ _tag: 'Memory', memory: SHORT })).toBe(
      '“Keep answers short” is forgotten.',
    );
  });
});

const TWO = [
  { chatId: 'one', title: 'One' },
  { chatId: 'two', title: 'Two' },
];

describe('several chats archived at once', () => {
  it('are brought back together, but for one that was never archived', () => {
    const all = { _tag: 'Chats', chats: TWO } as const;
    expect(removedLine(all)).toBe('2 chats are archived.');
    const left = removedWithout(all, 'one');
    expect(left).toEqual({ _tag: 'Chats', chats: [TWO[1]] });
    expect(left === null ? left : removedWithout(left, 'two')).toBeNull();
  });
});

const seen = (
  chats: ReadonlyArray<Partial<ChatSeen>>,
  messages: ReadonlyArray<object> = [],
) =>
  ({
    props: props(null),
    data: {
      chats: {
        value: {
          _tag: 'Success',
          value: chats.map((chat) => ({ ...CHAT, ...chat })),
        },
      },
      sent: { value: [] },
      messages: { value: { _tag: 'Success', value: messages } },
      files: { value: { _tag: 'Success', value: [] } },
    },
  }) as unknown as Parameters<typeof chatsListed>[0];

const MANY = [
  { chatId: 'newest' },
  { chatId: 'builds', jobs: 1 },
  { chatId: 'writes', status: 'Working' },
  { chatId: 'put-away', isArchived: true },
  { chatId: 'asks', status: 'Waiting' },
  { chatId: 'oldest' },
] as const;

const ids = (chats: ReadonlyArray<ChatSeen>) =>
  chats.map(({ chatId }) => chatId);

describe('the chats', () => {
  it('are listed with those that wait for an answer first, then those at work, then by time', () => {
    expect(ids(chatsListed(seen(MANY)))).toEqual([
      'asks',
      'builds',
      'writes',
      'newest',
      'oldest',
    ]);
  });

  it('are finished once they neither work nor wait, and nothing in them is still to be sent', () => {
    expect(ids(chatsFinished(seen(MANY)))).toEqual(['newest', 'oldest']);
    const unsent = {
      promptId: 'first',
      chatId: 'oldest',
      text: 'Hello',
      files: [],
      at: 1,
      start: null,
      isTakenBack: false,
    };
    expect(ids(chatsFinished(seen(MANY, [unsent])))).toEqual(['newest']);
  });

  it('say what they do in one line', () => {
    const line = (chat: Partial<ChatSeen>) =>
      chatLine({ ...CHAT, ...chat }, null);
    expect(line({ status: 'Waiting', jobs: 1 })).toBe(
      'Waiting for your answer',
    );
    expect(line({ status: 'Working', jobs: 1 })).toBe('Working…');
    expect(line({ jobs: 1 })).toBe('1 job still running');
    expect(line({ jobs: 2 })).toBe('2 jobs still running');
  });
});
