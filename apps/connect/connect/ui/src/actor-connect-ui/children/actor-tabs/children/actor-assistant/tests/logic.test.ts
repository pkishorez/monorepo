import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import type { Connection } from '../../../../../shared/index.ts';
import { Assistant } from '../index.ts';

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
  };
};

const ASKED = {
  chatId: 'a-chat',
  promptId: 'first',
  text: 'What is on my list?',
  agentId: 'claude',
  without: ['library'],
};

const UNSENT = { ...ASKED, why: 'No room' };

const NOT_SENT = { _tag: 'NotSent', ...UNSENT } as const;

const AGAIN = { _tag: 'RetryAsked', promptId: 'first' } as const;

const CHAT = {
  chatId: 'a-chat',
  title: 'My list',
  agentId: 'claude',
  saidAt: 1,
  status: 'Resting' as const,
  problem: null,
  prompts: [],
  without: [],
  asks: [],
};

const place = (chatId: string | null) =>
  ({
    _tag: 'Went',
    to: { _tag: 'Assistant', computerId: 'ada-mini', chatId },
  }) as const;

const commands = (s: {
  readonly running: ReadonlyArray<{ readonly name: string }>;
}) => s.running.map(({ name }) => name);

describe('Assistant', () => {
  it('closes a chat that did not start, and keeps what was asked', () => {
    const s = Story.start(Assistant, { props: props(null) });
    s.send(NOT_SENT).send(AGAIN).emitted(place('a-chat'));
    expect(s.model).toMatchObject({ started: ['a-chat'], unsent: [] });
    s.resolve('startChat', NOT_SENT);
    s.emitted({ _tag: 'ChatGone', chatId: 'a-chat' });
    expect(s.model).toMatchObject({ started: [], unsent: [UNSENT] });
  });

  it('leaves a chat that did start open when something more is not sent', () => {
    const s = Story.start(Assistant, { props: props('a-chat') });
    s.send(NOT_SENT);
    expect(() => s.emitted({ _tag: 'ChatGone', chatId: 'a-chat' })).toThrow();
    expect(s.model.unsent).toEqual([UNSENT]);
  });

  it('keeps each thing not sent until it is sent, dropped or there after all', () => {
    const s = Story.start(Assistant, { props: props(null) });
    s.send(NOT_SENT).send({ ...NOT_SENT, promptId: 'second' });
    s.send(place('another')).emitted(place('another'));
    s.send({ _tag: 'PrimaryAsked' });
    expect(s.model.unsent.map(({ promptId }) => promptId)).toEqual([
      'first',
      'second',
    ]);
    s.send({ _tag: 'DropAsked', promptId: 'second' });
    s.send({ _tag: 'Arrived', promptId: 'first' });
    expect(s.model.unsent).toEqual([]);
  });

  it('asks nothing of a Computer that is away, and keeps what was asked', () => {
    const s = Story.start(Assistant, { props: props(null, 'Unreached') });
    const before = commands(s);
    s.send(NOT_SENT).send(AGAIN);
    s.send({ _tag: 'RenameAsked', chatId: 'a-chat', title: 'Mine' });
    s.send({ _tag: 'RemoveAsked', chatId: 'a-chat' });
    expect(commands(s)).toEqual(before);
    expect(s.model.unsent).toEqual([UNSENT]);
  });

  it('starts nothing before it knows which agents are there', () => {
    const s = Story.start(Assistant, { props: props(null) });
    const { agentId: _, without: __, ...asked } = ASKED;
    s.send({ _tag: 'StartAsked', ...asked });
    expect(commands(s)).not.toContain('startChat');
  });

  it('switches the Apps of the next chat, each on its own', () => {
    const s = Story.start(Assistant, { props: props(null) });
    const switched = (app: string, isOn: boolean) =>
      s.send({ _tag: 'AppSwitched', app, isOn });
    switched('todos', false);
    switched('library', false);
    switched('todos', false);
    expect(s.model.without).toEqual(['library', 'todos']);
    switched('library', true);
    expect(s.model.without).toEqual(['todos']);
  });

  it('starts the next chat as usual again, and a retry as it was asked', () => {
    const s = Story.start(Assistant, { props: props(null) });
    s.send({ _tag: 'AppSwitched', app: 'todos', isOn: false });
    s.send({ _tag: 'AgentChosen', agentId: 'codex' });
    s.send(NOT_SENT).send(AGAIN).emitted(place('a-chat'));
    expect(s.model).toMatchObject({ agentId: null, without: [] });
    s.resolve('startChat', NOT_SENT);
    s.emitted({ _tag: 'ChatGone', chatId: 'a-chat' });
    expect(s.model.unsent).toEqual([UNSENT]);
  });

  it('says why something was refused, until the User goes on', () => {
    const s = Story.start(Assistant, { props: props(null) });
    s.send({ _tag: 'Refused', why: 'No room' });
    expect(s.model.refused).toBe('No room');
    s.send(place('another')).emitted(place('another'));
    expect(s.model.refused).toBeNull();
  });

  it('offers to undo only what was removed, also when Undo fails', () => {
    const s = Story.start(Assistant, { props: props(null) });
    const removed = { ...CHAT, chatId: 'another' };
    s.send({ _tag: 'NotRestored', chat: removed, why: 'No room' });
    expect(s.model).toMatchObject({ refused: 'No room', removed });
    s.send({ _tag: 'NotRemoved', chatId: 'a-chat', why: 'No room' });
    expect(s.model.removed).toEqual(removed);
    s.send({ _tag: 'NotRemoved', chatId: 'another', why: 'No room' });
    expect(s.model.removed).toBeNull();
  });

  it('starts a chat only while it can be shown as coming, in random Stories', () =>
    Effect.runPromise(
      Story.check(
        Assistant,
        { props: props(null) },
        {
          invariant: ({ model, running }) =>
            running.filter(({ name }) => name === 'startChat').length === 0 ||
            model.started.length > 0 ||
            model.unsent.length > 0,
          runs: 100,
        },
      ),
    ));
});
