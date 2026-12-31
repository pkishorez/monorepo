import { describe, expect, it } from 'vitest';
import { instructionsFor, runsWith } from '../shared/index.ts';

const OPUS = { model: 'opus', effort: 'high', speed: null } as const;

describe('what a message is sent with', () => {
  it('is what its chat is set to, for each kind of agent', () => {
    expect(runsWith({ _tag: 'Claude', ...OPUS })).toEqual({
      model: { id: 'opus', effort: 'high', speed: 'standard' },
    });
    expect(
      runsWith({
        _tag: 'Codex',
        model: null,
        effort: null,
        speed: 'priority',
        webSearch: false,
      }),
    ).toEqual({
      model: { speed: 'priority' },
      native: { thread: { config: { web_search: 'disabled' } } },
    });
    expect(
      runsWith({ _tag: 'Codex', ...OPUS, webSearch: null }),
    ).not.toHaveProperty('native');
    expect(
      runsWith({ _tag: 'Antigravity', model: null, effort: null }),
    ).toEqual({
      model: {},
    });
  });

  it('names no App its chat does without', () => {
    const said = instructionsFor({
      computers: [
        {
          computerId: 'macbook',
          name: 'Ada-MacBook',
          apps: ['todos', 'library'],
          isHere: true,
        },
      ],
      without: ['todos'],
      memories: [],
      isScheduled: false,
    });
    expect(said).toMatch(/^- Ada-MacBook \(this computer\): library$/m);
  });
});
