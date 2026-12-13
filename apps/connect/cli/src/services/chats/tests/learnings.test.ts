import { describe, expect, it } from 'vitest';
import {
  fromLine,
  LEARNINGS_MAX,
  parseLearnings,
  upsertLearning,
} from '../real/learnings.js';

const learning = (title: string, learned = 'likes short titles') => ({
  title,
  learned,
  why: 'saves a round trip',
  from: fromLine(Date.UTC(2026, 11, 13), 'abc'),
});

describe('learnings.md', () => {
  it('adds an entry in the brief format', () => {
    expect(upsertLearning('', learning('Titles'))).toBe(
      [
        '## Titles',
        '- Learned: likes short titles',
        '- Why it matters: saves a round trip',
        '- From: 2026-12-13 · chat abc',
        '',
      ].join('\n'),
    );
  });

  it('updates an entry by its title instead of repeating it', () => {
    const once = upsertLearning('', learning('Titles'));
    const twice = upsertLearning(
      once,
      learning('  titles ', 'likes them very short'),
    );
    const { entries } = parseLearnings(twice);
    expect(entries).toHaveLength(1);
    expect(entries[0]!.title).toBe('titles');
    expect(entries[0]!.body).toContain('likes them very short');
  });

  it('keeps the other entries and what came before them', () => {
    const start = '# Learnings\n\n## First\n- Learned: a\n';
    const next = upsertLearning(start, learning('Second'));
    expect(
      next.startsWith('# Learnings\n\n## First\n- Learned: a\n\n## Second'),
    ).toBe(true);
  });

  it(`keeps at most ${LEARNINGS_MAX}, dropping the oldest`, () => {
    let text = '';
    for (let n = 0; n < LEARNINGS_MAX + 3; n++)
      text = upsertLearning(text, learning(`Entry ${n}`));
    const { entries } = parseLearnings(text);
    expect(entries).toHaveLength(LEARNINGS_MAX);
    expect(entries[0]!.title).toBe('Entry 3');
    expect(entries.at(-1)!.title).toBe(`Entry ${LEARNINGS_MAX + 2}`);
  });

  it('keeps every field on one line', () => {
    const text = upsertLearning('', learning('Multi', 'one\nand two'));
    expect(text).toContain('- Learned: one and two\n');
  });
});
