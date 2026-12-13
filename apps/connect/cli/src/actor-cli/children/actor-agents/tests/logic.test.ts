import { describe, expect, it } from 'vitest';
import type { InstanceOf } from '@kestack/kabuki/types';
import { init, readyUpdates, recoveringUpdates } from '../logic/index.js';
import type { AgentsShape } from '../logic/shared/index.js';

type Model = InstanceOf<typeof AgentsShape>['model'];

const dataOf = (model: Model, tag: 'Recovering' | 'Ready' = 'Ready') =>
  ({ model, state: { _tag: tag }, props: undefined, at: 0 }) as never;

const modelOf = (change: Partial<Model> = {}): Model => ({
  ...init(undefined as never).model,
  ...change,
});

describe('the Agents settings, as Messages', () => {
  it('starts Recovering, and is Ready with what the store held', () => {
    expect(init(undefined as never).state).toEqual({ _tag: 'Recovering' });
    expect(
      recoveringUpdates.Recovered!(
        { _tag: 'Recovered', on: ['claude'], models: [] },
        dataOf(modelOf(), 'Recovering'),
      ),
    ).toMatchObject({
      model: { on: ['claude'], stored: { on: ['claude'], models: [] } },
      state: { _tag: 'Ready' },
      emit: { _tag: 'OffChanged', off: ['codex', 'opencode', 'antigravity'] },
    });
  });

  it('tells its parent every agent that is off whenever one is turned, so their Chats can stop', () => {
    expect(
      readyUpdates.AgentTurned!(
        { _tag: 'AgentTurned', provider: 'codex', on: false },
        dataOf(modelOf({ on: ['claude', 'codex'] })),
      ),
    ).toEqual({
      model: { on: ['claude'] },
      emit: { _tag: 'OffChanged', off: ['codex', 'opencode', 'antigravity'] },
    });
  });

  it('changes nothing for an agent already as asked', () => {
    expect(
      readyUpdates.AgentTurned!(
        { _tag: 'AgentTurned', provider: 'codex', on: false },
        dataOf(modelOf({ on: ['claude'] })),
      ),
    ).toEqual({});
  });

  it('keeps no Model of an agent turned off before the list arrives', () => {
    expect(
      readyUpdates.ModelsSet!(
        { _tag: 'ModelsSet', models: [{ provider: 'codex', model: 'gpt' }] },
        dataOf(modelOf({ on: ['claude'] })),
      ),
    ).toEqual({});
  });
});
