import { describe, expect, it } from 'vitest';
import { init, updates } from '../logic/updates.ts';

describe('Reload', () => {
  it('asks for a fresh list and stops spinning once it arrives', () => {
    const start = init({ deck: null } as never);
    const asked = updates.Reloaded!({} as never, start as never) as {
      readonly model: { readonly reloads: number; readonly reloading: boolean };
    };
    expect(asked.model).toEqual({ reloads: 1, reloading: true });

    const listed = updates.Listed!(
      { sources: [], permission: 'granted' } as never,
      { ...start, model: { ...start.model, ...asked.model } } as never,
    ) as { readonly model: { readonly reloading: boolean } };
    expect(listed.model.reloading).toBe(false);
  });
});
