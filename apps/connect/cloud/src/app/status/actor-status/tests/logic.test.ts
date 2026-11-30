import { describe, expect, it } from 'vitest';
import { init, updates } from '../logic/index.ts';

const model = init({
  computer: 'ada-macbook',
  plugin: 'todos',
  instance: 'work',
}).model;

const settled = (action: 'Delete' | 'Stop') =>
  (
    updates.Settled as (...given: ReadonlyArray<unknown>) => {
      readonly model: Record<string, unknown>;
      readonly command?: { readonly name: string; readonly args: unknown };
    }
  )({ _tag: 'Settled', action }, { model: { ...model, asking: action } });

describe('the Status Page, once an action is done', () => {
  it('goes back to its Computer once the Instance is deleted', () => {
    const after = settled('Delete');
    expect(after.model).toEqual({ asking: null, deleting: false });
    expect(after.command).toMatchObject({
      name: 'back to',
      args: { route: { _tag: 'Computer', id: 'ada-macbook' } },
    });
  });

  it('stays after any other action', () => {
    expect(settled('Stop').command).toBeUndefined();
  });
});
