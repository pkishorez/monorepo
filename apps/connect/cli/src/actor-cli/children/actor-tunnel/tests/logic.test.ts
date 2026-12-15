import { describe, expect, it } from 'vitest';
import type { InstanceOf } from '@kestack/kabuki/types';
import { init, type TunnelShape, updates } from '../logic/index.js';

type Data = InstanceOf<typeof TunnelShape>;

const active = (reachable: boolean | null) => {
  const started = init({ port: 0, reachEvery: 60_000, rotateKeyEvery: 60_000 });
  return {
    ...started,
    props: { routes: {}, plugins: {}, computerId: 'c1' },
    state: { _tag: 'Active', url: 'https://t1.example', reachable },
  } as Data;
};

const missesBeforeRestart = (from: Data) => {
  let data = from;
  for (let misses = 1; misses <= 100; misses++) {
    const { model, state } = updates.TunnelUnreachable!(
      { _tag: 'TunnelUnreachable' },
      { ...data, at: 0 },
    ) as Partial<Data>;
    if (state?._tag === 'SettingUp') return misses;
    data = { ...data, model: { ...data.model, ...model }, state } as Data;
  }
  return null;
};

describe('a tunnel that cannot be reached', () => {
  it('waits for a new address Cloudflare has not published yet', () => {
    expect(missesBeforeRestart(active(null))).toBe(20);
  });

  it('is opened again after three misses once it was reached', () => {
    expect(missesBeforeRestart(active(true))).toBe(3);
  });
});
