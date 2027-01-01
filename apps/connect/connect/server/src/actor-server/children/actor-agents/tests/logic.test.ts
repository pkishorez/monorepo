import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import type { ExploreOptions, Steps } from '@kestack/kabuki/fake/types';
import { Agents } from '../index.ts';
import type { Agent } from '../shape.ts';
import { liveAgents, samePlace, seenAgents, toCheck } from '../shared/index.ts';

const CLAUDE: Agent = {
  agentId: 'claude',
  list: 'all',
  provider: 'claude',
  name: 'Claude',
  home: 'claude',
  addedAt: 0,
  removedAt: null,
};

const GPT: Agent = {
  ...CLAUDE,
  agentId: 'openai',
  provider: 'openai',
  name: 'ChatGPT',
  home: 'opencode-1',
  addedAt: 1,
};

const BOTH = [CLAUDE, GPT];

const WORK: Agent = {
  ...CLAUDE,
  agentId: 'work',
  name: 'Claude work',
  home: 'claude-1',
  addedAt: 5,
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
  agents: ReadonlyArray<Agent> = BOTH,
) => s.resolve('recover', { _tag: 'Recovered', agents });

const workers = (s: Steps<typeof Agents>) =>
  s.running.map(({ name, ...rest }) =>
    'key' in rest && rest.key !== undefined ? `${name} ${rest.key}` : name,
  );

const seen = (s: Steps<typeof Agents>) => seenAgents(s.model).agents;

describe('Recovering', () => {
  it('reads what was kept, then asks each agent how it is', () =>
    story((s) => {
      expect(workers(s)).toEqual(['recover']);
      recovered(s);
      expect(s.state._tag).toBe('Ready');
      expect(workers(s)).toEqual([
        'check claude#1',
        'check openai#1',
        'keepClaudeCodeUpdated',
      ]);
      expect(seen(s)).toMatchObject([
        { agentId: 'claude', status: null, isChecking: true },
        { agentId: 'openai', status: null, isChecking: true },
      ]);
    }));

  it('leaves an agent out that was removed, and never asks it', () =>
    story((s) => {
      recovered(s, [...BOTH, { ...WORK, removedAt: 9 }]);
      expect(seen(s)).toHaveLength(2);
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
      expect(seen(s)).toHaveLength(2);
      expect(s.model.refused).toEqual({ work: 'full' });
    }));

  it('takes a new agent out again when it is renamed before it was kept, and that fails', () =>
    story((s) => {
      recovered(s)
        .send({ _tag: 'AddAsked', agent: WORK })
        .send({ _tag: 'RenameAsked', agentId: 'work', name: 'Two' });
      s.resolve('keep', 'work#2', {
        _tag: 'NotKept',
        agentId: 'work',
        turn: 2,
        why: 'full',
      });
      expect(seen(s)).toHaveLength(2);
    }));

  it('never holds one account twice, added or put back', () =>
    story((s) => {
      recovered(s, [...BOTH, { ...WORK, home: 'claude', removedAt: 9 }])
        .send({ _tag: 'AddAsked', agent: { ...CLAUDE, agentId: 'again' } })
        .send({ _tag: 'RestoreAsked', agentId: 'work' });
      expect(Object.keys(s.model.refused)).toEqual(['again', 'work']);
      expect(seen(s)).toHaveLength(2);
    }));

  it('goes back to what was kept when a second change fails before the first was kept', () =>
    story((s) => {
      recovered(s)
        .send({ _tag: 'RenameAsked', agentId: 'claude', name: 'One' })
        .send({ _tag: 'RenameAsked', agentId: 'claude', name: 'Two' });
      expect(workers(s)).toContain('keep claude#2');
      s.resolve('keep', 'claude#2', {
        _tag: 'NotKept',
        agentId: 'claude',
        turn: 2,
        why: 'full',
      });
      expect(seen(s)[0]).toMatchObject({ name: 'Claude' });
    }));

  it('never shows one put back as it was before it was removed', () =>
    story((s) => {
      recovered(s);
      s.resolve('check', 'openai#1', {
        _tag: 'Checked',
        agentId: 'openai',
        asked: 1,
        status: READY,
      });
      s.send({ _tag: 'RemoveAsked', agentId: 'openai', at: 5 });
      s.send({ _tag: 'RestoreAsked', agentId: 'openai' });
      expect(seen(s)[1]).toMatchObject({ status: null, isChecking: true });
    }));
});

describe('removing an account', () => {
  const removed = (s: Steps<typeof Agents>) =>
    recovered(s).send({ _tag: 'RemoveAsked', agentId: 'openai', at: 9 });

  it('signs out of it only once that is kept', () =>
    story((s) => {
      removed(s);
      expect(workers(s)).not.toContain('signOut');
      s.resolve('keep', 'openai#1', {
        _tag: 'Kept',
        agentId: 'openai',
        turn: 1,
      }).expectRunning('signOut');
    }));

  it('leaves it signed in when it is put back before that', () =>
    story((s) => {
      removed(s).send({ _tag: 'RestoreAsked', agentId: 'openai' });
      s.send({ _tag: 'Kept', agentId: 'openai', turn: 1 });
      expect(workers(s)).not.toContain('signOut');
    }));
});

describe('Claude Code', () => {
  const asked = (s: Steps<typeof Agents>, work: 'Installing' | 'Updating') =>
    s.send({ _tag: 'ClaudeCodeAsked', work });

  it('is worked on once at a time, and then each Claude is asked again', () =>
    story((s) => {
      recovered(s);
      asked(asked(s, 'Installing'), 'Updating');
      expect(workers(s)).toContain('claudeCode Installing');
      expect(workers(s)).not.toContain('claudeCode Updating');
      s.resolve('claudeCode', 'Installing', { _tag: 'ClaudeCodeReady' });
      expect(s.model.claudeCode).toBeNull();
      expect(workers(s)).toContain('check claude#2');
      expect(workers(s)).toContain('check openai#1');
    }));

  it('is asked again after it was updated by itself, and work goes on', () =>
    story((s) => {
      asked(recovered(s), 'Updating');
      s.send({ _tag: 'ClaudeCodeUpdated' });
      expect(workers(s)).toContain('claudeCode Updating');
      expect(workers(s)).toContain('check claude#2');
    }));

  it('says why it could not be worked on, and can be tried again', () =>
    story((s) => {
      asked(recovered(s), 'Updating');
      s.resolve('claudeCode', 'Updating', {
        _tag: 'ClaudeCodeFailed',
        why: 'offline',
      });
      expect(s.model.claudeCode).toEqual({ _tag: 'Failed', why: 'offline' });
      asked(s, 'Updating');
      expect(workers(s)).toContain('claudeCode Updating');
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
      expect(seen(s)[0]?.usage).toEqual(USAGE);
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
  const step = (s: Steps<typeof Agents>) => seen(s)[0]?.signIn;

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
      for (const one of live)
        expect(live.filter((other) => samePlace(one, other))).toHaveLength(1);
      if (state._tag === 'Recovering') return;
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
            { _tag: 'Recovered', agents: [...BOTH, WORK] },
            { _tag: 'Recovered', agents: BOTH },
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
          claudeCode: [
            { _tag: 'ClaudeCodeReady' },
            { _tag: 'ClaudeCodeFailed', why: 'no' },
          ],
          keepClaudeCodeUpdated: [],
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
          { _tag: 'RenameAsked', agentId: 'claude', name: 'Mine' },
          { _tag: 'RemoveAsked', agentId: 'work', at: 4 },
          { _tag: 'RestoreAsked', agentId: 'work' },
          { _tag: 'SignInAsked', agentId: 'work' },
        ],
        depth: 5,
      },
    );
  });
});
