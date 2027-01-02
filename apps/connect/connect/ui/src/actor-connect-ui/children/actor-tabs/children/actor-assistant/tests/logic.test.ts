import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import type { Connection } from '../../../../../shared/index.ts';
import { Assistant } from '../index.ts';
import { removedLine } from '../shared/index.ts';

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
  status: 'Resting' as const,
  problem: null,
  prompts: [],
  settings: CHOSEN,
  without: [],
  asks: [],
};

const REMOVED = { _tag: 'Chat', chat: CHAT } as const;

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
    ['chat', REMOVED, 'a-chat', 'RestoreChat.run'],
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

  it('undoes also while its Computer is away, when the open chat asks', () => {
    const s = Story.start(Assistant, { props: props('a-chat', 'Unreached') });
    s.send({ _tag: 'NotRestored', removed: REMOVED, why: 'No room' });
    s.childEmit('chat', 'a-chat', { _tag: 'Undone' });
    s.expectRunning('RestoreChat.run');
  });
});

describe('what was removed', () => {
  it('is said by its name', () => {
    expect(removedLine(REMOVED)).toBe('“My list” is removed.');
    expect(removedLine({ _tag: 'Memory', memory: SHORT })).toBe(
      '“Keep answers short” is forgotten.',
    );
  });
});
