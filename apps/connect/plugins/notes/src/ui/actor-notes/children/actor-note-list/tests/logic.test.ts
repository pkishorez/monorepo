import { describe, expect, it } from 'vitest';
import { agoOf, excerptOf, nowOf, shownOf } from '../logic/shared/index.ts';

const note = (title: string, body: string) => ({
  id: title,
  title,
  body,
  pinned: false,
  version: 1,
  createdAt: 1,
  updatedAt: 1,
});

const listed = (query: string) =>
  ({
    model: { query },
    props: {
      notes: [note('Groceries', '- milk\n- Bread'), note('Plan', 'ship it')],
      now: 5,
    },
    data: { now: { value: 0 } },
  }) as unknown as Parameters<typeof shownOf>[0];

describe('which notes a search shows', () => {
  it('shows every note for no words', () => {
    expect(shownOf(listed('  ')).map(({ title }) => title)).toEqual([
      'Groceries',
      'Plan',
    ]);
  });

  it('shows the notes with every word, in title or body, in any case', () => {
    expect(shownOf(listed('bread MILK')).map(({ title }) => title)).toEqual([
      'Groceries',
    ]);
    expect(shownOf(listed('plan ship')).map(({ title }) => title)).toEqual([
      'Plan',
    ]);
    expect(shownOf(listed('plan milk'))).toEqual([]);
  });
});

describe('how a note is listed', () => {
  it('says how long ago it changed', () => {
    const now = Date.UTC(2026, 11, 4, 12);
    expect(agoOf(now - 20_000, now)).toBe('just now');
    expect(agoOf(now - 5 * 60_000, now)).toBe('5 min ago');
    expect(agoOf(now - 3 * 3_600_000, now)).toBe('3 h ago');
    expect(agoOf(now - 3 * 86_400_000, now)).toMatch(/Dec/);
  });

  it('tells the time from when the notes were heard until the clock ticks', () => {
    expect(nowOf(listed(''))).toBe(5);
  });

  it('shows the start of its body without Markdown marks', () => {
    expect(excerptOf('# Plan\n\n- **ship** it')).toBe('Plan ship it');
    expect(excerptOf('a'.repeat(200))).toHaveLength(140);
  });
});
