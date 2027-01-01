import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import type { AgentSeen } from '../../../../../../../../../../replica/index.ts';
import type { Connection } from '../../../../../../../../../shared/index.ts';
import { Agents } from '../index.ts';
import {
  extraLine,
  leftLine,
  shortLeft,
  usageRows,
} from '../../../../../../../shared/index.ts';
import {
  NOT_SAID,
  agentLine,
  asksForYou,
  favouritesLine,
  mainToAdd,
} from '../shared/index.ts';

const DAY = 24 * 60 * 60 * 1000;
const NOW = new Date(2026, 0, 1, 18).getTime();
const FULL = new Date(2026, 0, 1, 23).getTime();

const left = (percent: number): AgentSeen['usage'] => ({
  windows: [{ span: 'week', about: null, left: percent, fullAt: FULL }],
  extra: null,
});

const props = (link: Connection['link'] = 'Online') => ({
  account: { id: 'ada', email: 'ada@kestack.test', name: 'Ada', image: null },
  connections: {
    connectServer: 'connect-1',
    computers: {
      'ada-mini': { link, seen: { apps: [], leftBehind: [] } },
    },
  },
  computer: {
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
  },
  agent: null,
  isModelsShown: false,
});

const start = (link?: Connection['link']) =>
  Story.start(Agents, { props: props(link) });

const claude: AgentSeen = {
  agentId: 'claude',
  provider: 'claude',
  name: 'Claude',
  takesKey: false,
  isChecking: false,
  usage: null,
  signIn: null,
  status: {
    _tag: 'Ready',
    account: 'ada@kestack.test',
    plan: 'Max',
    models: [
      {
        id: 'sonnet',
        name: 'Sonnet',
        efforts: ['low', 'high'],
        speeds: [],
        isRecommended: true,
      },
      {
        id: 'haiku',
        name: 'Haiku',
        efforts: [],
        speeds: [],
        isRecommended: false,
      },
    ],
  },
};

const running = (s: ReturnType<typeof start>) =>
  s.running.map(({ name }) => name);

const asksSent = (s: ReturnType<typeof start>) =>
  running(s).filter((name) => name === 'askAgent').length;

describe('Agents', () => {
  it('opens a new account once it is added', () => {
    const s = start();
    s.send({ _tag: 'AddingTurned', to: 'Main' });
    s.send({ _tag: 'AddAsked', provider: 'openai' }).expectRunning('addAgent');
    expect(s.model.adding).toBeNull();
    s.resolve('addAgent', { _tag: 'Added', agentId: 'openai' });
    s.emitted({
      _tag: 'Went',
      to: { _tag: 'Agent', computerId: 'ada-mini', agent: 'openai' },
    });
  });

  it('says why it was refused, until something else is asked', () => {
    const s = start();
    s.send({ _tag: 'Refused', why: 'It is there already.' });
    expect(s.model.refused).toBe('It is there already.');
    s.send({ _tag: 'Renamed', agentId: 'claude', name: 'Ada' });
    expect(s.model.refused).toBeNull();
  });

  it('checks a key until the Computer took it or refused it', () => {
    const s = start();
    const gives = () =>
      s.send({ _tag: 'KeyGiven', agentId: 'google', key: 'a-key' });
    gives();
    expect(s.model).toMatchObject({ asking: null, givingKey: 'google' });
    s.resolve('giveKey', { _tag: 'KeyRefused', why: 'That key was wrong.' });
    expect(s.model).toMatchObject({
      givingKey: null,
      refused: 'That key was wrong.',
    });
    gives();
    s.resolve('giveKey', { _tag: 'KeyTaken' });
    expect(s.model).toMatchObject({
      givingKey: null,
      refused: null,
      connected: 'google',
    });
  });

  it('says that an account is connected once its sign-in ends, and not after it was stopped', () => {
    const s = start();
    s.send({ _tag: 'SignInAsked', agentId: 'openai' });
    expect(s.model).toMatchObject({ signingIn: 'openai', connected: null });
    s.send({ _tag: 'SignInStopped', agentId: 'openai' });
    expect(s.model.signingIn).toBeNull();
    s.send({ _tag: 'SignInAsked', agentId: 'openai' });
    s.send({ _tag: 'Connected', agentId: 'openai' });
    expect(s.model).toMatchObject({ signingIn: null, connected: 'openai' });
    s.send({ _tag: 'NoticeGone' });
    expect(s.model.connected).toBeNull();
  });

  it('leaves an account that it signs out of', () => {
    const s = start();
    s.send({ _tag: 'AskingTurned', to: 'SignOut' });
    s.send({ _tag: 'RemoveAsked', agentId: 'claude' }).emitted({
      _tag: 'Went',
      to: { _tag: 'Computer', computerId: 'ada-mini' },
    });
    expect(s.model.asking).toBeNull();
  });

  it('asks the Computer for each thing, and while it is away only for what can wait', () => {
    const sends = (link?: Connection['link']) => {
      const s = start(link);
      const before = s.running.length;
      s.send({ _tag: 'CheckAsked', agentId: 'claude' });
      s.send({ _tag: 'SignInAsked', agentId: 'claude' });
      s.send({ _tag: 'CodeGiven', agentId: 'claude', code: 'a-code' });
      s.send({ _tag: 'SignInStopped', agentId: 'claude' });
      s.send({ _tag: 'InstallAsked' });
      s.send({ _tag: 'UpdateAsked' });
      if (link === undefined) return asksSent(s);
      s.send({ _tag: 'AddAsked', provider: 'openai' });
      s.send({ _tag: 'KeyGiven', agentId: 'google', key: 'a-key' });
      expect(s.running.length).toBe(before);
      s.send({ _tag: 'Renamed', agentId: 'claude', name: 'Ada' });
      s.send({ _tag: 'RemoveAsked', agentId: 'claude' });
      return s.running.length - before;
    };
    expect(sends()).toBe(6);
    expect(sends('Unreached')).toBe(2);
  });
});

describe('what an account says of itself', () => {
  it.each([
    [claude, 'ada@kestack.test · Max'],
    [{ ...claude, isChecking: true }, 'ada@kestack.test · Max'],
    [{ ...claude, status: null }, 'Checking…'],
    [{ ...claude, status: { _tag: 'Missing' } }, 'Not installed'],
    [
      {
        ...claude,
        status: { _tag: 'Outdated', version: '1.0.0', canUpdate: true },
      },
      'Needs an update',
    ],
    [{ ...claude, status: { _tag: 'SignedOut' } }, 'Sign in needed'],
    [
      {
        ...claude,
        status: { _tag: 'SignedOut' },
        signIn: { _tag: 'Starting' },
      },
      'Signing in…',
    ],
    [{ ...claude, usage: left(65) }, 'Max · 65% left this week'],
    [{ ...claude, usage: left(0) }, 'Used up until 23:00'],
    [
      {
        ...claude,
        status: { _tag: 'Ready', account: null, plan: null, models: [] },
      },
      'Signed in',
    ],
  ] as ReadonlyArray<[AgentSeen, string]>)('of %j', (agent, line) => {
    expect(agentLine(agent, true, NOW)).toBe(line);
  });

  it('says what it said last while its Computer is away, never that it is checking', () => {
    const checking = { ...claude, isChecking: true };
    expect(agentLine(checking, false, NOW)).toBe('ada@kestack.test · Max');
    expect(agentLine({ ...checking, status: null }, false, NOW)).toBe(NOT_SAID);
  });
});

describe('how much of its plan is left', () => {
  it('is asked about once it is used up, and not after it is full again', () => {
    const usedUp = { ...claude, usage: left(0) };
    expect(asksForYou(usedUp, NOW)).toBe(true);
    expect(asksForYou(usedUp, NOW + DAY)).toBe(false);
    expect(asksForYou({ ...claude, usage: left(1) }, NOW)).toBe(false);
  });

  it('is said in one line by the window that ends first', () => {
    const usage = (now: number, week: number) => ({
      windows: [
        { span: 'now' as const, about: null, left: now, fullAt: FULL },
        { span: 'week' as const, about: 'Opus', left: 1, fullAt: FULL },
        { span: 'week' as const, about: null, left: week, fullAt: FULL + DAY },
      ],
      extra: null,
    });
    expect(leftLine(usage(85, 62), NOW)).toBe('62% left this week');
    expect(leftLine(usage(9, 62), NOW)).toBe('9% left');
    expect(shortLeft(usage(85, 62), NOW)).toBe('62% left');
    expect(shortLeft(usage(0, 62), NOW)).toBe('Used up');
    expect(shortLeft(usage(0, 62), FULL)).toBe('62% left');
    expect(shortLeft(null, NOW)).toBeNull();
  });

  it('is said for each window, with when it is full again', () => {
    const usage = {
      windows: [
        { span: 'now' as const, about: null, left: 85.4, fullAt: FULL },
        {
          span: 'week' as const,
          about: 'Fable',
          left: 0,
          fullAt: FULL + 2 * DAY,
        },
        { span: 'week' as const, about: null, left: 40, fullAt: null },
      ],
      extra: null,
    };
    expect(usageRows(usage, NOW)).toEqual([
      { name: 'Now', left: 85, line: '85% left', full: 'Full again at 23:00' },
      {
        name: 'Fable this week',
        left: 0,
        line: 'Used up',
        full: 'Full again on Sat, 23:00',
      },
      { name: 'This week', left: 40, line: '40% left', full: null },
    ]);
  });

  it('says what was paid beside the plan, and up to how much', () => {
    const extra = { used: 12.5, limit: 200, currency: 'EUR' };
    expect(extraLine({ windows: [], extra })).toBe('€12.50 of €200');
    expect(extraLine({ windows: [], extra: { ...extra, limit: null } })).toBe(
      '€12.50',
    );
    expect(extraLine({ windows: [], extra: null })).toBeNull();
  });
});

const known = <A>(value: A) => ({ value: { _tag: 'Success', value } });

const seenWith = (
  agents: ReadonlyArray<AgentSeen>,
  favourites: ReadonlyArray<object> = [],
) =>
  ({
    data: {
      agents: known({ agents, claudeCode: null }),
      favourites: known({ favourites }),
      providers: known({ providers: [] }),
    },
  }) as unknown as Parameters<typeof mainToAdd>[0];

describe('what can be added', () => {
  it('says which one would be a second', () => {
    const names = mainToAdd(seenWith([claude])).map(({ name }) => name);
    expect(names.slice(0, 2)).toEqual(['Another Claude account', 'ChatGPT']);
  });
});

describe('the Favourites', () => {
  it('say what a new chat uses, or how to choose', () => {
    const haiku = {
      computerId: 'ada-mini',
      agentId: 'claude',
      model: 'haiku',
      effort: null,
      speed: null,
      seenAs: { agent: 'Claude', model: 'Haiku' },
    };
    const line = (favourites: ReadonlyArray<object>) =>
      favouritesLine(seenWith([claude], favourites), 'ada-mini');
    expect(line([haiku])).toBe('New chats use Haiku');
    expect(line([])).toBe('Choose the ones you use most');
    expect(line([{ ...haiku, computerId: 'ada-studio' }])).toBe(
      'Choose the ones you use most',
    );
  });
});
