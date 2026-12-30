import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import type { ExploreOptions, Steps } from '@kestack/kabuki/fake/types';
import { Agents } from '../index.ts';
import type { Agent } from '../shape.ts';
import {
  liveAgents,
  seenAgents,
  toCheck,
  usualAgents,
} from '../shared/index.ts';

const HOME = '/Users/ada';

const USUAL = usualAgents({
  Claude: `${HOME}/.claude`,
  Codex: `${HOME}/.codex`,
  Antigravity: `${HOME}/.gemini`,
});

const WORK: Agent = {
  agentId: 'work',
  list: 'all',
  kind: 'Claude',
  name: 'Claude work',
  home: `${HOME}/.claude-work`,
  model: null,
  effort: null,
  addedAt: 5,
  firstSince: null,
  removedAt: null,
};

const READY = {
  _tag: 'Ready' as const,
  account: 'ada@kestack.dev',
  plan: 'Max',
  models: [],
};

const USAGE = { windows: [], extra: null };

const story = (play: (s: Steps<typeof Agents>) => void) =>
  Effect.runPromise(Effect.scoped(Effect.map(Story.make(Agents, {}), play)));

const recovered = (
  s: Steps<typeof Agents>,
  agents: ReadonlyArray<Agent> = USUAL,
) => s.resolve('recover', { _tag: 'Recovered', agents });

const workers = (s: Steps<typeof Agents>) =>
  s.running.map(({ name, ...rest }) =>
    'key' in rest && rest.key !== undefined ? `${name} ${rest.key}` : name,
  );

const first = (s: Steps<typeof Agents>) =>
  seenAgents(s.model).find(({ isFirst }) => isFirst)?.agentId;

describe('Recovering', () => {
  it('reads what was kept, then asks each agent how it is', () =>
    story((s) => {
      expect(workers(s)).toEqual(['recover']);
      recovered(s);
      expect(s.state._tag).toBe('Ready');
      expect(workers(s)).toEqual(['check claude#1', 'check codex#1']);
      expect(seenAgents(s.model)).toMatchObject([
        { agentId: 'claude', status: null, isChecking: true },
        { agentId: 'codex', status: null, isChecking: true },
      ]);
    }));

  it('leaves an agent out that was removed, and never asks it', () =>
    story((s) => {
      recovered(s, [...USUAL, { ...WORK, removedAt: 9 }]);
      expect(seenAgents(s.model)).toHaveLength(2);
      expect(workers(s)).not.toContain('check work#1');
    }));
});

describe('Ready', () => {
  it('keeps an agent added, and asks how it is', () =>
    story((s) => {
      recovered(s).send({ _tag: 'AddAsked', agent: WORK });
      expect(workers(s)).toContain('keep work#1');
      expect(workers(s)).toContain('check work#1');
      s.resolve('keep', 'work#1', { _tag: 'Kept', agentId: 'work', turn: 1 });
      expect(s.model.keeping).toEqual({});
    }));

  it('takes an agent back out that could not be kept, and says why', () =>
    story((s) => {
      recovered(s).send({ _tag: 'AddAsked', agent: WORK });
      s.resolve('keep', 'work#1', {
        _tag: 'NotKept',
        agentId: 'work',
        turn: 1,
        why: 'full',
      });
      expect(seenAgents(s.model)).toHaveLength(2);
      expect(s.model.refused).toEqual({ work: 'full' });
    }));

  it('takes a new agent out again when it is changed before it was kept, and that fails', () =>
    story((s) => {
      recovered(s)
        .send({ _tag: 'AddAsked', agent: WORK })
        .send({
          _tag: 'ChangeAsked',
          agentId: 'work',
          change: { name: 'Two' },
          at: 6,
        });
      s.resolve('keep', 'work#2', {
        _tag: 'NotKept',
        agentId: 'work',
        turn: 2,
        why: 'full',
      });
      expect(seenAgents(s.model)).toHaveLength(2);
    }));

  it('says why it dropped what is not possible any more', () =>
    story((s) => {
      recovered(s, [...USUAL, WORK])
        .send({ _tag: 'AddAsked', agent: { ...WORK, agentId: 'again' } })
        .send({
          _tag: 'ChangeAsked',
          agentId: 'claude',
          change: { home: WORK.home },
          at: 1,
        });
      expect(s.model.refused).toEqual({
        again: 'Claude work already uses this folder.',
        claude: 'Claude work already uses this folder.',
      });
      expect(s.model.agents).toHaveLength(3);
    }));

  it('goes back to what was kept when a second change fails before the first was kept', () =>
    story((s) => {
      recovered(s)
        .send({
          _tag: 'ChangeAsked',
          agentId: 'claude',
          change: { name: 'One' },
          at: 1,
        })
        .send({
          _tag: 'ChangeAsked',
          agentId: 'claude',
          change: { name: 'Two' },
          at: 2,
        });
      expect(workers(s)).toContain('keep claude#2');
      s.resolve('keep', 'claude#2', {
        _tag: 'NotKept',
        agentId: 'claude',
        turn: 2,
        why: 'full',
      });
      expect(seenAgents(s.model)[0]).toMatchObject({ name: 'Claude' });
    }));

  it('asks again after a new home folder, and never shows the old account as its', () =>
    story((s) => {
      recovered(s);
      s.resolve('check', 'claude#1', {
        _tag: 'Checked',
        agentId: 'claude',
        asked: 1,
        status: READY,
      });
      s.send({
        _tag: 'ChangeAsked',
        agentId: 'claude',
        change: { home: WORK.home },
        at: 1,
      });
      expect(seenAgents(s.model)[0]).toMatchObject({
        home: WORK.home,
        status: null,
        isChecking: true,
      });
    }));

  it('never lets two agents use one home folder', () =>
    story((s) => {
      recovered(s, [...USUAL, WORK]).send({
        _tag: 'ChangeAsked',
        agentId: 'claude',
        change: { home: WORK.home },
        at: 1,
      });
      expect(seenAgents(s.model)[0]?.home).toBe(`${HOME}/.claude`);
    }));

  it('uses the one chosen last first, and the one before it once that is removed', () =>
    story((s) => {
      recovered(s, [...USUAL, WORK]);
      expect(first(s)).toBe('claude');
      s.send({
        _tag: 'ChangeAsked',
        agentId: 'codex',
        change: { isFirst: true },
        at: 1,
      });
      s.send({
        _tag: 'ChangeAsked',
        agentId: 'work',
        change: { isFirst: true },
        at: 5,
      });
      expect(first(s)).toBe('work');
      s.send({ _tag: 'RemoveAsked', agentId: 'work', at: 5 });
      expect(first(s)).toBe('codex');
      s.send({ _tag: 'RestoreAsked', agentId: 'work' });
      expect(first(s)).toBe('work');
    }));

  it('uses one that is ready first, until one is chosen', () =>
    story((s) => {
      recovered(s);
      s.resolve('check', 'claude#1', {
        _tag: 'Checked',
        agentId: 'claude',
        asked: 1,
        status: { _tag: 'SignedOut' },
      });
      s.resolve('check', 'codex#1', {
        _tag: 'Checked',
        agentId: 'codex',
        asked: 1,
        status: READY,
      });
      expect(first(s)).toBe('codex');
    }));
});

describe('usage', () => {
  const checked = (s: Steps<typeof Agents>, asked: number) =>
    s.resolve('check', `claude#${asked}`, {
      _tag: 'Checked',
      agentId: 'claude',
      asked,
      status: READY,
    });

  it('is read once an agent is ready, and stays while it is read again', () =>
    story((s) => {
      checked(recovered(s), 1);
      expect(workers(s)).toContain('usage claude#1');
      s.resolve('usage', 'claude#1', {
        _tag: 'UsageRead',
        agentId: 'claude',
        asked: 1,
        usage: USAGE,
      });
      expect(workers(s)).not.toContain('usage claude#1');
      s.send({ _tag: 'CheckAsked', agentId: 'claude' });
      checked(s, 2);
      expect(workers(s)).toContain('usage claude#2');
      expect(seenAgents(s.model)[0]?.usage).toEqual(USAGE);
    }));
});

describe('signing in', () => {
  const asked = (s: Steps<typeof Agents>) =>
    recovered(s).send({ _tag: 'SignInAsked', agentId: 'claude' });
  const shown = (s: Steps<typeof Agents>, wantsCode = true) =>
    asked(s).send({
      _tag: 'SignInShown',
      agentId: 'claude',
      turn: 1,
      link: 'https://claude.ai',
      code: null,
      wantsCode,
    });
  const step = (s: Steps<typeof Agents>) => seenAgents(s.model)[0]?.signIn;

  it('shows a link, takes a code, and asks the agent how it is once it is done', () =>
    story((s) => {
      asked(s);
      expect(workers(s)).toContain('signIn claude#1');
      expect(step(s)).toEqual({ _tag: 'Starting' });
      s.send({
        _tag: 'SignInShown',
        agentId: 'claude',
        turn: 1,
        link: 'https://claude.ai',
        code: null,
        wantsCode: true,
      }).send({ _tag: 'CodeGiven', agentId: 'claude', code: 'abc' });
      expect(step(s)).toEqual({ _tag: 'Checking' });
      s.resolve('signIn', 'claude#1', {
        _tag: 'SignedIn',
        agentId: 'claude',
        turn: 1,
      });
      expect(step(s)).toBeNull();
      expect(workers(s)).toContain('check claude#2');
    }));

  it('says why it failed, and forgets the code', () =>
    story((s) => {
      shown(s).send({ _tag: 'CodeGiven', agentId: 'claude', code: 'abc' });
      s.resolve('signIn', 'claude#1', {
        _tag: 'NotSignedIn',
        agentId: 'claude',
        turn: 1,
        why: 'wrong',
      });
      expect(step(s)).toEqual({ _tag: 'Failed', why: 'wrong' });
      expect(JSON.stringify(s.model)).not.toContain('abc');
      expect(workers(s)).not.toContain('signIn claude#1');
    }));

  it('takes no code where the program wants none', () =>
    story((s) => {
      shown(s, false).send({
        _tag: 'CodeGiven',
        agentId: 'claude',
        code: 'abc',
      });
      expect(step(s)).toMatchObject({ _tag: 'Waiting' });
    }));

  it('ends when it is stopped, and when its agent is removed', () =>
    story((s) => {
      shown(s).send({ _tag: 'SignInStopped', agentId: 'claude' });
      expect(workers(s)).not.toContain('signIn claude#1');
      s.send({ _tag: 'SignInAsked', agentId: 'claude' }).send({
        _tag: 'RemoveAsked',
        agentId: 'claude',
        at: 1,
      });
      expect(s.model.signIns).toEqual({});
    }));
});

describe('every order of events', () => {
  const rules = {
    invariant: ({ state, model }) => {
      const live = liveAgents(model);
      expect(new Set(live.map(({ home }) => home)).size).toBe(live.length);
      if (state._tag === 'Recovering') return;
      const seen = seenAgents(model);
      expect(seen.filter(({ isFirst }) => isFirst)).toHaveLength(
        live.length === 0 ? 0 : 1,
      );
      const homeless = Object.keys(model.signIns).filter(
        (id) => !live.some(({ agentId }) => agentId === id),
      );
      expect(homeless).toEqual([]);
      expect(toCheck(model).every(({ removedAt }) => removedAt === null)).toBe(
        true,
      );
    },
  } satisfies Omit<ExploreOptions<typeof Agents>, 'depth' | 'workers'>;

  it('keeps its rules in every Story, which never ends, as each change is another turn', () => {
    Story.explore(
      Agents,
      {},
      {
        ...rules,
        workers: {
          recover: [
            { _tag: 'Recovered', agents: [...USUAL, WORK] },
            { _tag: 'Recovered', agents: USUAL },
          ],
          check: (key = '') => {
            const [agentId = '', asked = ''] = key.split('#');
            return [
              { _tag: 'Checked', agentId, asked: Number(asked), status: READY },
            ];
          },
          usage: (key = '') => {
            const [agentId = '', asked = ''] = key.split('#');
            return [
              { _tag: 'UsageRead', agentId, asked: Number(asked), usage: null },
            ];
          },
          signIn: (key = '') => {
            const [agentId = '', turn = ''] = key.split('#');
            return [
              { _tag: 'SignedIn', agentId, turn: Number(turn) },
              { _tag: 'NotSignedIn', agentId, turn: Number(turn), why: 'no' },
            ];
          },
          keep: (key = '') => {
            const [agentId = '', turn = ''] = key.split('#');
            return [
              { _tag: 'Kept', agentId, turn: Number(turn) },
              { _tag: 'NotKept', agentId, turn: Number(turn), why: 'full' },
            ];
          },
        },
        messages: [
          { _tag: 'AddAsked', agent: { ...WORK, agentId: 'new' } },
          {
            _tag: 'ChangeAsked',
            agentId: 'claude',
            change: { home: WORK.home, isFirst: true },
            at: 3,
          },
          { _tag: 'RemoveAsked', agentId: 'work', at: 4 },
          { _tag: 'RestoreAsked', agentId: 'work' },
          { _tag: 'SignInAsked', agentId: 'work' },
        ],
        depth: 5,
      },
    );
  });
});
