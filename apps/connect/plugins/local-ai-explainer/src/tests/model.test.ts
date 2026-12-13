import { describe, expect, it } from 'vitest';
import type { ModelChoice } from '@kestack/connect-plugin/server';
import { chooseModel } from '../server/model.ts';

const MODELS: ReadonlyArray<ModelChoice> = [
  { provider: 'opencode', model: 'openrouter/google/gemini-3-pro' },
  { provider: 'claude', model: 'claude-opus-5-5', effort: 'high' },
  { provider: 'codex', model: 'gpt-5.5' },
  { provider: 'claude', model: 'claude-sonnet-5' },
];

describe('the model a series is researched with', () => {
  it('keeps a model the series named', () => {
    expect(chooseModel({ agent: 'claude', model: 'claude-x' }, MODELS)).toEqual(
      { id: 'claude-x' },
    );
  });

  it('takes the first Models entry of the series’ agent, with its effort', () => {
    expect(chooseModel({ agent: 'claude', model: '' }, MODELS)).toEqual({
      id: 'claude-opus-5-5',
      effort: 'high',
    });
    expect(chooseModel({ agent: 'codex', model: '' }, MODELS)).toEqual({
      id: 'gpt-5.5',
    });
  });

  it('leaves the agent’s default when the list has none it runs', () => {
    expect(chooseModel({ agent: 'codex', model: '' }, [])).toEqual({});
    expect(
      chooseModel({ agent: 'codex', model: '' }, MODELS.slice(0, 2)),
    ).toEqual({});
  });
});
