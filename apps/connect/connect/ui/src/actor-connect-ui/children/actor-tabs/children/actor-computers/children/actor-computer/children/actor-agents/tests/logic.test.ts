import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import type { AgentSeen } from '../../../../../../../../../../replica/index.ts';
import type { Connection } from '../../../../../../../../../shared/index.ts';
import { ChooseHome } from '../children/actor-choose-home/index.ts';
import { Agents } from '../index.ts';
import {
  NOT_SAID,
  agentLine,
  asksForYou,
  extraLine,
  kindsToAdd,
  nameFor,
  shortPath,
  toModel,
  usageRows,
} from '../shared/index.ts';
import {
  effortsOf,
  modelsByAge,
  modelsToChoose,
} from '../../../../../../../shared/index.ts';

const USER_HOME = '/Users/ada';
const WORK = `${USER_HOME}/.claude-work`;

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
});

const start = (link?: Connection['link']) =>
  Story.start(Agents, { props: props(link) });

const claude: AgentSeen = {
  agentId: 'claude',
  kind: 'Claude',
  name: 'Claude',
  home: `${USER_HOME}/.claude`,
  model: null,
  effort: null,
  isFirst: true,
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

describe('Agents', () => {
  it('adds the folder chosen as an agent, and closes', () => {
    const s = start();
    s.send({ _tag: 'HomeAsked', agentId: null });
    s.send({ _tag: 'HomeChosen', folder: WORK, kind: 'Claude' });
    expect(s.state).toEqual({ _tag: 'Still' });
    expect(running(s)).toContain('addAgent');
  });

  it('gives an agent the folder chosen for it, and adds none', () => {
    const s = start();
    s.send({ _tag: 'HomeAsked', agentId: 'claude' });
    s.send({ _tag: 'HomeChosen', folder: WORK, kind: 'Claude' });
    expect(s.state).toEqual({ _tag: 'Still' });
    expect(running(s)).not.toContain('addAgent');
  });

  it('says why it was refused, until something else is asked', () => {
    const s = start();
    s.send({ _tag: 'Refused', why: 'Claude already uses this folder.' });
    expect(s.model.refused).toBe('Claude already uses this folder.');
    s.send({ _tag: 'AgentChanged', agentId: 'claude', change: { name: 'A' } });
    expect(s.model.refused).toBeNull();
  });

  it('asks nothing of a Computer that is away', () => {
    const before = start().running.length;
    const s = start('Unreached');
    s.send({ _tag: 'AgentChanged', agentId: 'claude', change: { name: 'A' } });
    s.send({ _tag: 'CheckAsked', agentId: 'claude' });
    s.send({ _tag: 'RemoveAsked', agentId: 'claude' });
    s.send({ _tag: 'HomeAsked', agentId: null });
    s.send({ _tag: 'HomeChosen', folder: WORK, kind: 'Claude' });
    expect(s.running).toHaveLength(before);
    expect(s.state).toEqual({ _tag: 'Still' });
  });

  it('looks for a folder only once asked, in Stories of 3 steps, as what it asks grows without end', () => {
    Story.explore(
      Agents,
      { props: props() },
      {
        depth: 3,
        states: 40_000,
        invariant: ({ state, model }) =>
          state._tag === 'Still' || model.opened > 0,
      },
    );
  });
});

describe('ChooseHome', () => {
  it('goes into a folder, and passes on the one picked', () => {
    const s = Story.start(ChooseHome, {
      props: { computer: 'Ada-Mini', reach: null, taken: [], kind: null },
    });
    s.send({ _tag: 'FolderEntered', path: USER_HOME });
    expect(s.model.path).toBe(USER_HOME);
    s.send({ _tag: 'HomePicked', folder: WORK, kind: 'Claude' });
    s.emitted({ _tag: 'Chosen', folder: WORK, kind: 'Claude' });
  });
});

describe('what an agent says of itself', () => {
  it.each([
    [claude, 'ada@kestack.test · Max'],
    [{ ...claude, isChecking: true }, 'ada@kestack.test · Max'],
    [{ ...claude, status: null }, 'Checking…'],
    [{ ...claude, status: { _tag: 'NotInstalled' } }, 'Not installed'],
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
        kind: 'Codex',
        status: { _tag: 'Ready', account: null, plan: null, models: [] },
      },
      'Codex, signed in',
    ],
  ] as ReadonlyArray<[AgentSeen, string]>)('of %j', (agent, line) => {
    expect(agentLine(agent, true, NOW)).toBe(line);
  });

  it('says what it said last while its Computer is away, never that it is checking', () => {
    const checking = { ...claude, isChecking: true };
    expect(agentLine(checking, false, NOW)).toBe('ada@kestack.test · Max');
    expect(agentLine({ ...checking, status: null }, false, NOW)).toBe(NOT_SAID);
  });

  it('is named after its folder', () => {
    expect(nameFor(WORK, 'Claude')).toBe('Claude work');
    expect(nameFor(`${USER_HOME}/.claude`, 'Claude')).toBe('Claude');
    expect(nameFor(`${USER_HOME}/side-project`, 'Codex')).toBe(
      'Codex side project',
    );
  });

  it('shortens only a folder inside the home folder', () => {
    expect(shortPath(WORK, USER_HOME)).toBe('~/.claude-work');
    expect(shortPath('/Users/adam/x', USER_HOME)).toBe('/Users/adam/x');
  });
});

describe('how much of its plan is left', () => {
  it('is asked about once it is used up, and not after it is full again', () => {
    const usedUp = { ...claude, usage: left(0) };
    expect(asksForYou(usedUp, NOW)).toBe(true);
    expect(asksForYou(usedUp, NOW + DAY)).toBe(false);
    expect(asksForYou({ ...claude, usage: left(1) }, NOW)).toBe(false);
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
        full: 'Full again on Saturday, 23:00',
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

describe('signing in', () => {
  it('asks the Computer, and nothing while it is away', () => {
    const asks = (link?: Connection['link']) => {
      const s = start(link);
      s.send({ _tag: 'SignInAsked', agentId: 'claude' });
      s.send({ _tag: 'CodeGiven', agentId: 'claude', code: 'a-code' });
      s.send({ _tag: 'SignInStopped', agentId: 'claude' });
      return running(s).filter((name) => name === 'askAgent').length;
    };
    expect(asks()).toBe(3);
    expect(asks('Unreached')).toBe(0);
  });

  it('opens a new agent once it is added', () => {
    const s = start();
    s.send({ _tag: 'AddAsked', kind: 'Codex' });
    expect(running(s)).toContain('addNewAgent');
    s.send({ _tag: 'Added', agentId: 'codex-2' });
    s.emitted({
      _tag: 'Went',
      to: { _tag: 'Agent', computerId: 'ada-mini', agent: 'codex-2' },
    });
  });

  it('offers one Antigravity only, which has no folder of its own to choose', () => {
    const seenWith = (agents: ReadonlyArray<AgentSeen>) => ({
      data: {
        agents: {
          status: 'ready' as const,
          value: {
            _tag: 'Success' as const,
            value: {
              userHome: USER_HOME,
              homes: {
                Claude: `${USER_HOME}/.claude`,
                Codex: `${USER_HOME}/.codex`,
                Antigravity: `${USER_HOME}/.gemini`,
              },
              agents,
            },
            fetching: false,
            stale: false,
            paused: false,
            hasOlder: false,
            loadingOlder: false,
            at: 0,
          },
        },
      },
    });
    expect(kindsToAdd(seenWith([]))).toHaveLength(3);
    expect(
      kindsToAdd(
        seenWith([{ ...claude, kind: 'Antigravity', agentId: 'agy' }]),
      ).map(({ kind }) => kind),
    ).toEqual(['Claude', 'Codex']);
  });
});

describe('its models', () => {
  it('leave out the one that is the same as Automatic', () => {
    const same = {
      id: 'default',
      name: 'Default',
      efforts: [],
      speeds: [],
      isRecommended: true,
    };
    const status = claude.status?._tag === 'Ready' ? claude.status : null;
    const models = [same, ...(status?.models ?? [])];
    expect(
      modelsToChoose({
        ...claude,
        status: status === null ? null : { ...status, models },
      }).map(({ id }) => id),
    ).toEqual(['sonnet', 'haiku']);
  });
});

describe('older models', () => {
  it('are those with a newer one of the same name', () => {
    const named = (name: string) => ({
      id: name,
      name,
      efforts: [],
      speeds: [],
      isRecommended: false,
    });
    const { newest, older } = modelsByAge({
      ...claude,
      status: {
        _tag: 'Ready',
        account: null,
        plan: null,
        models: ['Opus 5.6', 'Opus 5.10', 'Sonnet 5.6'].map(named),
      },
    });
    expect(newest.map(({ name }) => name)).toEqual(['Opus 5.10', 'Sonnet 5.6']);
    expect(older.map(({ name }) => name)).toEqual(['Opus 5.6']);
  });
});

describe('thinking', () => {
  it('follows the recommended model until one is chosen', () => {
    expect(effortsOf(claude, null)).toEqual(['low', 'high']);
    expect(effortsOf(claude, 'haiku')).toEqual([]);
  });

  it('is dropped with a model that cannot do it', () => {
    const high: AgentSeen = { ...claude, effort: 'high' };
    expect(toModel(high, 'haiku')).toEqual({ model: 'haiku', effort: null });
    expect(toModel(high, 'sonnet')).toEqual({ model: 'sonnet' });
  });
});
