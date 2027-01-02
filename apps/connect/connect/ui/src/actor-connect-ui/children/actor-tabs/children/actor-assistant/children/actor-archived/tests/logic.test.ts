import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import { Archived } from '../index.ts';
import { chatsArchived } from '../../../shared/index.ts';
import { deletedLine } from '../shared/index.ts';

const CHAT = {
  chatId: 'a-chat',
  title: 'My list',
  agentId: 'claude',
  saidAt: 1,
  isArchived: true,
  status: 'Resting' as const,
  jobs: 0,
  problem: null,
  prompts: [],
  settings: { model: null, effort: null, speed: null },
  without: [],
  asks: [],
};

const OTHER = { ...CHAT, chatId: 'another', title: 'Errands' };

const start = () =>
  Story.start(Archived, {
    props: {
      account: {
        id: 'ada',
        email: 'ada@kestack.test',
        name: 'Ada',
        image: null,
      },
      computer: {
        computerId: 'ada-mini',
        name: 'Ada-Mini',
        status: { _tag: 'Online', address: 'https://ada.test', key: 'one' },
        serverSha256: 'connect-1',
        problem: null,
        lastHeardAt: '2026-01-01T00:00:00.000Z',
        apps: [],
      },
      chatId: null,
    },
  });

describe('Archived', () => {
  it('offers Undo again for each chat that could not be put back', () => {
    const s = start();
    for (const chat of [CHAT, OTHER])
      s.send({ _tag: 'NotRestored', chat, why: 'No room' });
    expect(s.model).toEqual({ refused: 'No room', deleted: [CHAT, OTHER] });
    s.send({ _tag: 'UndoAsked' });
    expect(s.model).toEqual({ refused: null, deleted: [] });
    s.expectRunning('RestoreChat.run').expectRunning('RestoreChat.run');
  });

  it('offers no Undo for a chat that was not deleted', () => {
    const s = start();
    for (const chat of [CHAT, OTHER])
      s.send({ _tag: 'NotRestored', chat, why: 'No room' });
    s.send({ _tag: 'NotDeleted', chatId: 'a-chat', why: 'Not now' });
    expect(s.model).toEqual({ refused: 'Not now', deleted: [OTHER] });
  });

  it('lets go of each notice alone', () => {
    const s = start();
    s.send({ _tag: 'NotRestored', chat: CHAT, why: 'No room' });
    s.send({ _tag: 'NoticeGone', notice: 'refused' });
    expect(s.model).toEqual({ refused: null, deleted: [CHAT] });
    s.send({ _tag: 'NoticeGone', notice: 'deleted' });
    expect(s.model.deleted).toEqual([]);
  });

  it('holds only what is archived, and says what was deleted', () => {
    const chats = [{ ...CHAT, isArchived: false }, OTHER];
    expect(
      chatsArchived({
        data: { chats: { value: { _tag: 'Success', value: chats } } },
      } as never),
    ).toEqual([OTHER]);
    expect(deletedLine([CHAT])).toBe('“My list” is deleted.');
    expect(deletedLine([CHAT, OTHER])).toBe('2 chats are deleted.');
  });
});
