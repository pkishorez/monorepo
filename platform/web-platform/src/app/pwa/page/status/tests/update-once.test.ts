import { describe, expect, it } from 'vitest';
import { claimUpdate, type SessionStore, UPDATE_ONCE_KEY } from '../index.js';

const storeOf = (): SessionStore & { readonly kept: Map<string, string> } => {
  const kept = new Map<string, string>();
  return {
    kept,
    getItem: (key) => kept.get(key) ?? null,
    setItem: (key, value) => void kept.set(key, value),
  };
};

describe('claimUpdate', () => {
  it('lets a page take an update once per build it runs, so a page still on that build after the reload is not reloaded again', () => {
    const store = storeOf();
    expect(claimUpdate('build-a', store)).toBe(true);
    expect(store.kept.get(UPDATE_ONCE_KEY)).toBe('build-a');
    expect(claimUpdate('build-a', store)).toBe(false);
    expect(claimUpdate('build-a', store)).toBe(false);
  });

  it('takes the next update once the page runs the build it updated to', () => {
    const store = storeOf();
    expect(claimUpdate('build-a', store)).toBe(true);
    expect(claimUpdate('build-b', store)).toBe(true);
    expect(claimUpdate('build-b', store)).toBe(false);
  });

  it('never updates on its own when it cannot keep the record', () => {
    expect(claimUpdate('build-a', null)).toBe(false);
    const refusing: SessionStore = {
      getItem: () => null,
      setItem: () => {
        throw new Error('QuotaExceededError');
      },
    };
    expect(claimUpdate('build-a', refusing)).toBe(false);
    const forgetting: SessionStore = { getItem: () => null, setItem: () => {} };
    expect(claimUpdate('build-a', forgetting)).toBe(false);
  });
});
