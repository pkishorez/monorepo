import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import type { AgentSeen } from '../../../../../../../../replica/index.ts';
import type { Connection } from '../../../../../../../shared/index.ts';
import { ChooseHome } from '../children/actor-choose-home/index.ts';
import { ComputerPage } from '../index.ts';
import {
  NOT_SAID,
  agentLine,
  effortsOf,
  modelsToChoose,
  nameFor,
  shortPath,
  signInCommand,
  toModel,
} from '../shared/index.ts';

const USER_HOME = '/Users/ada';
const WORK = `${USER_HOME}/.claude-work`;

const SEEN = {
  userHome: USER_HOME,
  homes: { Claude: `${USER_HOME}/.claude`, Codex: `${USER_HOME}/.codex` },
};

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
  Story.start(ComputerPage, { props: props(link) });

const claude: AgentSeen = {
  agentId: 'claude',
  kind: 'Claude',
  name: 'Claude',
  home: `${USER_HOME}/.claude`,
  model: null,
  effort: null,
  isFirst: true,
  isChecking: false,
  status: {
    _tag: 'Ready',
    account: 'ada@kestack.test',
    plan: 'Max',
    models: [
      {
        id: 'sonnet',
        name: 'Sonnet',
        efforts: ['low', 'high'],
        isRecommended: true,
      },
      { id: 'haiku', name: 'Haiku', efforts: [], isRecommended: false },
    ],
  },
};

const running = (s: ReturnType<typeof start>) =>
  s.running.map(({ name }) => name);

describe('ComputerPage', () => {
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
      ComputerPage,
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
    [{ ...claude, isChecking: true }, 'Checking…'],
    [{ ...claude, status: null }, 'Checking…'],
    [{ ...claude, status: { _tag: 'NotInstalled' } }, 'Not installed'],
    [{ ...claude, status: { _tag: 'SignedOut' } }, 'Sign in needed'],
    [
      {
        ...claude,
        kind: 'Codex',
        status: { _tag: 'Ready', account: null, plan: null, models: [] },
      },
      'Codex, signed in',
    ],
  ] as ReadonlyArray<[AgentSeen, string]>)('of %j', (agent, line) => {
    expect(agentLine(agent, true)).toBe(line);
  });

  it('says what it said last while its Computer is away, never that it is checking', () => {
    const checking = { ...claude, isChecking: true };
    expect(agentLine(checking, false)).toBe('ada@kestack.test · Max');
    expect(agentLine({ ...checking, status: null }, false)).toBe(NOT_SAID);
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

describe('how to sign in', () => {
  it.each([
    [claude.home, 'claude auth login'],
    [WORK, 'CLAUDE_CONFIG_DIR=~/.claude-work claude auth login'],
    [
      `${USER_HOME}/it's mine`,
      `CLAUDE_CONFIG_DIR='${USER_HOME}/it'\\''s mine' claude auth login`,
    ],
  ])('with %s', (home, command) => {
    expect(signInCommand({ kind: 'Claude', home }, SEEN)).toBe(command);
  });

  it('knows the usual home also when it is a link to another folder', () => {
    const home = `${USER_HOME}/dotfiles/claude`;
    const homes = { ...SEEN.homes, Claude: home };
    expect(signInCommand({ kind: 'Claude', home }, { ...SEEN, homes })).toBe(
      'claude auth login',
    );
  });

  it('makes the folder first for Codex, which never does', () => {
    const home = `${USER_HOME}/.codex-2`;
    expect(signInCommand({ kind: 'Codex', home }, SEEN)).toBe(
      'mkdir -p ~/.codex-2 && CODEX_HOME=~/.codex-2 codex login',
    );
  });
});

describe('its models', () => {
  it('leave out the one that is the same as Automatic', () => {
    const same = {
      id: 'default',
      name: 'Default',
      efforts: [],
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

describe('thinking', () => {
  it('follows the recommended model until one is chosen', () => {
    expect(effortsOf(claude)).toEqual(['low', 'high']);
    expect(effortsOf({ ...claude, model: 'haiku' })).toEqual([]);
  });

  it('is dropped with a model that cannot do it', () => {
    const high: AgentSeen = { ...claude, effort: 'high' };
    expect(toModel(high, 'haiku')).toEqual({ model: 'haiku', effort: null });
    expect(toModel(high, 'sonnet')).toEqual({ model: 'sonnet' });
  });
});
