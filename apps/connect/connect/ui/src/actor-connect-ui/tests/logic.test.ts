import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import { ConnectUi } from '../index.ts';

const ada = {
  id: 'ada',
  email: 'ada@kestack.test',
  name: 'Ada',
  image: null,
};

const who = { account: ada, accounts: [ada], switchingTo: null, problem: null };

const opened = {
  address: '/',
  _tag: 'Open',
  who,
  connections: { connectServer: 'connect-1', computers: {} },
  downloads: [],
  hasMicrophone: false,
  isTouch: false,
  talk: null,
};

const TALK = {
  talkId: 'a-talk',
  title: 'New chat',
  computerId: 'ada-macbook',
  chatId: null,
};

const WAVE = { from: 0, peaks: [0.2] };

const start = () => Story.start(ConnectUi, {});

const open = () => {
  const s = start();
  s.resolve('open', {
    _tag: 'Opened',
    address: '/',
    who,
    connectServer: 'connect-1',
  });
  return s;
};

interface Seen {
  readonly state: { readonly _tag: string };
  readonly running: ReadonlyArray<{ readonly name: string }>;
}

const listensOnceOpen = ({ state, running }: Seen) => {
  const names = running.map(({ name }) => name);
  return (
    names.includes('open') === (state._tag === 'Opening') &&
    names.includes('accounts') === (state._tag === 'Open')
  );
};

describe('ConnectUi', () => {
  it('opens for the account signed in, and hears what changes', () => {
    const s = open();
    expect(s.state).toEqual(opened);
    s.send({
      _tag: 'AccountsTold',
      who: { ...who, problem: 'Couldn’t switch' },
    });
    expect(s.state).toEqual({
      ...opened,
      who: { ...who, problem: 'Couldn’t switch' },
    });
  });

  it('says why it could not open, and opens again when asked', () => {
    const s = start();
    s.resolve('open', { _tag: 'OpenFailed', why: 'No answer' });
    expect(s.state).toEqual({ _tag: 'Failed', why: 'No answer' });
    s.send({ _tag: 'TryAsked' }).expectRunning('open');
    expect(s.state).toEqual({ _tag: 'Opening' });
  });

  it('keeps what a Computer said last while its connection is broken', () => {
    const seen = { apps: [], leftBehind: ['todos'] };
    const s = open();
    for (const connection of [
      { link: 'Online', seen },
      { link: 'Unreached', seen: null },
    ] as const)
      s.send({
        _tag: 'ConnectionSaid',
        computerId: 'ada-macbook',
        connection,
      });
    expect(s.state).toEqual({
      ...opened,
      connections: {
        connectServer: 'connect-1',
        computers: { 'ada-macbook': { link: 'Unreached', seen } },
      },
    });
  });

  it('holds one recording at a time, and hears only that one', () => {
    const s = open();
    s.send({ _tag: 'TalkBegan', talk: TALK });
    s.send({ _tag: 'TalkHeard', talkId: 'a-talk', ms: 90, wave: WAVE });
    expect(s.state).toMatchObject({
      talk: { ...TALK, ms: 90, wave: WAVE, isDropped: false },
    });
    const next = { ...TALK, talkId: 'another-talk', title: 'My list' };
    s.send({ _tag: 'TalkBegan', talk: next });
    s.send({ _tag: 'TalkHeard', talkId: 'a-talk', ms: 180, wave: WAVE });
    s.send({ _tag: 'TalkLeft', talkId: 'a-talk' });
    expect(s.state).toMatchObject({ talk: { ...next, ms: 0 } });
    s.send({ _tag: 'TalkLeft', talkId: 'another-talk' });
    expect(s.state).toMatchObject({ talk: null });
  });

  it('marks a recording thrown away from elsewhere, and nothing when there is none', () => {
    const s = open();
    s.send({ _tag: 'TalkDropped' });
    expect(s.state).toMatchObject({ talk: null });
    s.send({ _tag: 'TalkBegan', talk: TALK }).send({ _tag: 'TalkDropped' });
    expect(s.state).toMatchObject({ talk: { isDropped: true } });
  });

  it('listens to the page it opened in only once open, in every Story', () => {
    expect(
      Story.explore(ConnectUi, {}, { invariant: listensOnceOpen, depth: 10 })
        .closed,
    ).toBe(true);
  });
});
