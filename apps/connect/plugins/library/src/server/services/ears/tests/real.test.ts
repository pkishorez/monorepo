import { describe, expect, it } from 'vitest';
import { heardWords } from '../real/speech/words.ts';

describe('speech to text', () => {
  it('groups tokens into words with their times', () => {
    expect(
      heardWords({
        tokens: [' Hel', 'lo', ',', ' world', '.'],
        timestamps: [0.1, 0.2, 0.32, 0.5, 0.9],
        durations: [0.1, 0.1, 0.04, 0.3, 0.04],
      }),
    ).toEqual([
      { text: 'Hello,', start: 0.1, end: 0.3 },
      { text: 'world.', start: 0.5, end: 0.8 },
    ]);
  });
});
