import { describe, expect, it } from 'vitest';
import { DAY, isOpen, opensAt } from '../index.ts';

describe('the release rule', () => {
  const pulse = { lastSeen: 1_000, waitDays: 30 } as const;

  it('opens the wait after the author was last seen', () => {
    expect(opensAt(pulse)).toBe(1_000 + 30 * DAY);
  });

  it('keeps letters sealed until then', () => {
    expect(isOpen(pulse, 1_000 + 30 * DAY - 1)).toBe(false);
  });

  it('opens them from that moment on', () => {
    expect(isOpen(pulse, 1_000 + 30 * DAY)).toBe(true);
  });
});
